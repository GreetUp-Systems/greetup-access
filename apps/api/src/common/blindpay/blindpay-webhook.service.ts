import { randomUUID } from "node:crypto";

import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { type Prisma } from "@access/database";

import {
  type BlindPayPayout,
  isBlindPayPayoutStatus,
  payoutFailureReason,
} from "./blindpay-payout.types";
import { BlindPayWebhookPrismaService } from "./blindpay-webhook-prisma.service";
import { type BlindPayWebhookHeaders, BlindPayWebhookVerifier } from "./blindpay-webhook.verifier";
import { BLINDPAY_WEBHOOK_SECRET, type BlindPayKycStatusValue } from "./blindpay.types";
import { payoutChanges, payoutIsNewer } from "./payout-changes";

const kycStatusMap = {
  verifying: "VERIFYING",
  approved: "APPROVED",
  rejected: "REJECTED",
  compliance_request: "COMPLIANCE_REQUEST",
  approved_rfi: "APPROVED_RFI",
} as const;
const operationalStatuses = new Set(["APPROVED", "APPROVED_RFI"]);
const customerLifecycleEvents = new Set(["customer.new", "customer.update"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Tolerance between BlindPay's clock and the database's when matching a customer to an attempt.
const clockSkewMs = 2 * 60 * 1000;
const payinEvents = new Set(["payin.new", "payin.update", "payin.complete"]);
const payoutEvents = new Set(["payout.new", "payout.update", "payout.complete"]);
const openPayinStatuses = new Set(["processing", "on_hold"]);
// payin.complete also fires for failed and refunded payins: the status decides (SPEC-005 §10).
const terminalPayinStatuses = new Set(["completed", "failed", "refunded"]);

interface WebhookResult {
  received: true;
}

@Injectable()
export class BlindPayWebhookService {
  private readonly logger = new Logger(BlindPayWebhookService.name);

  constructor(
    private readonly prisma: BlindPayWebhookPrismaService,
    private readonly verifier: BlindPayWebhookVerifier,
    @Inject(BLINDPAY_WEBHOOK_SECRET) private readonly webhookSecret: string,
  ) {}

  async handle(rawBody: Buffer, headers: BlindPayWebhookHeaders): Promise<WebhookResult> {
    const verified = this.verifier.verify(this.webhookSecret, rawBody, headers);
    const payload = this.parsePayload(rawBody);
    const eventType = this.requiredString(payload, "webhook_event");
    const resourceId = this.optionalString(payload, "id");

    await this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.blindPayWebhookDelivery.findUnique({
        where: { providerMessageId: verified.messageId },
      });
      if (existing !== null) {
        if (existing.payloadHash !== verified.payloadHash) {
          throw new BadRequestException({
            code: "webhook_replay_mismatch",
            message: "The webhook message ID was reused with another payload.",
          });
        }
        if (existing.processedAt !== null) {
          return;
        }
      } else {
        await transaction.blindPayWebhookDelivery.create({
          data: {
            providerMessageId: verified.messageId,
            eventType,
            ...(resourceId === undefined ? {} : { resourceId }),
            payloadHash: verified.payloadHash,
          },
        });
      }

      if (payinEvents.has(eventType)) {
        await this.applyPayin(transaction, payload, verified.messageId);
        await this.markProcessed(transaction, verified.messageId);
        return;
      }

      if (payoutEvents.has(eventType)) {
        await this.applyPayout(transaction, payload, verified.messageId);
        await this.markProcessed(transaction, verified.messageId);
        return;
      }

      if (!customerLifecycleEvents.has(eventType)) {
        await this.markProcessed(transaction, verified.messageId);
        return;
      }

      const externalCustomerId = this.requiredString(payload, "id");
      const providerStatus = this.requiredString(payload, "kyc_status");
      const kycStatus = kycStatusMap[providerStatus as BlindPayKycStatusValue];
      const updatedAt = this.optionalDate(payload, "updated_at");
      if (kycStatus === undefined) {
        this.logger.warn(
          `Unknown BlindPay KYC status for event ${verified.messageId} and resource ${externalCustomerId}.`,
        );
      }

      let customer = await transaction.blindPayCustomer.findUnique({
        where: { externalCustomerId },
      });
      if (customer === null) {
        // An unknown status still links the customer, failing closed as verifying, as the
        // creation itself does when the status read fails (SPEC-003 v1.8).
        if (
          await this.adoptPendingAttempt(
            transaction,
            payload,
            externalCustomerId,
            kycStatus ?? "VERIFYING",
            updatedAt,
          )
        ) {
          await this.markProcessed(transaction, verified.messageId);
          return;
        }
        // The creation request, or a concurrent event, may have linked it in the meantime: a new
        // statement sees what they committed.
        customer = await transaction.blindPayCustomer.findUnique({
          where: { externalCustomerId },
        });
        if (customer === null) {
          this.logger.warn(
            `Orphan BlindPay customer ${externalCustomerId} from event ${verified.messageId}.`,
          );
          await this.markProcessed(transaction, verified.messageId);
          return;
        }
      }
      if (kycStatus === undefined) {
        await this.markProcessed(transaction, verified.messageId);
        return;
      }

      const wasOperational = operationalStatuses.has(customer.kycStatus ?? "");
      const isOperational = operationalStatuses.has(kycStatus);
      // BlindPay does not deliver in order, so only a newer version of the customer changes it
      // (SPEC-003 v1.9). The condition also settles two events of the customer processed together.
      const applied = await transaction.blindPayCustomer.updateMany({
        where:
          updatedAt === null
            ? { id: customer.id, providerUpdatedAt: null }
            : {
                id: customer.id,
                OR: [{ providerUpdatedAt: null }, { providerUpdatedAt: { lt: updatedAt } }],
              },
        data: updatedAt === null ? { kycStatus } : { kycStatus, providerUpdatedAt: updatedAt },
      });
      if (applied.count === 0) {
        if (updatedAt === null) {
          this.logger.warn(
            `Ignored BlindPay customer event ${verified.messageId} for ${externalCustomerId} without updated_at.`,
          );
        } else {
          this.logger.log(
            `Ignored BlindPay customer event ${verified.messageId} for ${externalCustomerId}: the stored version is the same or newer.`,
          );
        }
        await this.markProcessed(transaction, verified.messageId);
        return;
      }

      if (customer.isCurrent && !wasOperational && isOperational) {
        await this.publishKycApproved(transaction, customer.producerId, customer.id);
      }

      await this.markProcessed(transaction, verified.messageId);
    });

    return { received: true };
  }

  /**
   * A customer the Access does not know is the outcome of a creation whose response never came
   * (SPEC-003 v1.8): its external_id is the producer, whose current attempt is still PENDING. A
   * customer created before that attempt began belongs to an earlier one and is not adopted.
   */
  private async adoptPendingAttempt(
    transaction: Prisma.TransactionClient,
    payload: Record<string, unknown>,
    externalCustomerId: string,
    kycStatus: (typeof kycStatusMap)[keyof typeof kycStatusMap],
    providerUpdatedAt: Date | null,
  ): Promise<boolean> {
    const producerId = this.optionalString(payload, "external_id");
    const createdAt = this.optionalDate(payload, "created_at");
    if (producerId === undefined || !uuidPattern.test(producerId) || createdAt === null) {
      return false;
    }

    const attempt = await transaction.blindPayCustomer.findFirst({
      where: { producerId, isCurrent: true, creationStatus: "PENDING" },
    });
    if (attempt === null || createdAt.getTime() < attempt.createdAt.getTime() - clockSkewMs) {
      return false;
    }

    const adopted = await transaction.blindPayCustomer.updateMany({
      where: { id: attempt.id, isCurrent: true, creationStatus: "PENDING" },
      data: {
        externalCustomerId,
        creationStatus: "CREATED",
        kycStatus,
        providerUpdatedAt,
        failureCode: null,
      },
    });
    if (adopted.count !== 1) {
      return false;
    }
    if (operationalStatuses.has(kycStatus)) {
      await this.publishKycApproved(transaction, attempt.producerId, attempt.id);
    }
    this.logger.log(`Adopted BlindPay customer ${externalCustomerId} for attempt ${attempt.id}.`);
    return true;
  }

  private async publishKycApproved(
    transaction: Prisma.TransactionClient,
    producerId: string,
    customerRecordId: string,
  ): Promise<void> {
    await transaction.outboxEvent.createMany({
      data: [
        {
          deduplicationKey: `producer:${producerId}:kyc_approved:v1`,
          aggregateType: "producer",
          aggregateId: producerId,
          eventType: "producer.kyc_approved",
          payload: { producerId, blindPayCustomerRecordId: customerRecordId },
        },
      ],
      skipDuplicates: true,
    });
  }

  /**
   * The withdrawal is found by the payout or, when the webhook comes before the answer to its
   * creation, by the quote, saved long before (SPEC-011 §6). The status decides, not the event.
   */
  private async applyPayout(
    transaction: Prisma.TransactionClient,
    payload: Record<string, unknown>,
    messageId: string,
  ): Promise<void> {
    const id = this.requiredString(payload, "id");
    const status = this.requiredString(payload, "status");
    if (!isBlindPayPayoutStatus(status)) {
      this.logger.warn(`Unknown BlindPay payout status for event ${messageId} and ${id}.`);
      return;
    }
    const quoteId = this.optionalString(payload, "quote_id");
    const withdrawal = await transaction.withdrawal.findFirst({
      where: {
        OR: [
          { externalPayoutId: id },
          ...(quoteId === undefined ? [] : [{ externalQuoteId: quoteId }]),
        ],
      },
      select: { id: true, status: true },
    });
    if (withdrawal === null) {
      this.logger.warn(`Ignored BlindPay payout ${id} of no withdrawal, from event ${messageId}.`);
      return;
    }

    const payout: BlindPayPayout = {
      id,
      status,
      updatedAt: this.optionalDate(payload, "updated_at"),
      failureReason: payoutFailureReason(payload),
    };
    const applied = await transaction.withdrawal.updateMany({
      where: { id: withdrawal.id, ...payoutIsNewer(payout) },
      data: payoutChanges(payout),
    });
    if (applied.count === 1 && status === "failed" && withdrawal.status !== "FAILED") {
      // The money stays with BlindPay and does not come back by itself: someone has to ask.
      this.logger.error(`Withdrawal ${withdrawal.id} failed at BlindPay as payout ${id}.`);
    }
  }

  private async applyPayin(
    transaction: Prisma.TransactionClient,
    payload: Record<string, unknown>,
    messageId: string,
  ): Promise<void> {
    const payinId = this.requiredString(payload, "id");
    const status = this.requiredString(payload, "status");
    if (!terminalPayinStatuses.has(status)) {
      if (!openPayinStatuses.has(status)) {
        this.logger.warn(`Unknown BlindPay payin status for event ${messageId} and ${payinId}.`);
      }
      if (this.pixArrived(payload)) {
        await this.markPaymentReceived(transaction, payinId);
      }
      return;
    }

    const purchase = await transaction.purchase.findUnique({
      where: { externalPayinId: payinId },
    });
    if (purchase === null) {
      throw this.purchaseNotReady();
    }

    if (purchase.status !== "AWAITING_PAYMENT") {
      const repeated =
        (status === "completed" &&
          (purchase.status === "PAYMENT_CONFIRMED" || purchase.status === "TICKET_ISSUED")) ||
        (status === "failed" && purchase.status === "PAYMENT_FAILED") ||
        (status === "refunded" && purchase.status === "PAYMENT_REFUNDED");
      if (!repeated) {
        this.logger.warn(
          `Ignored payin ${payinId} ${status} for purchase ${purchase.id} in ${purchase.status}.`,
        );
      }
      return;
    }

    if (status === "completed") {
      await this.confirmPayment(transaction, purchase);
      return;
    }

    await transaction.purchase.updateMany({
      where: { id: purchase.id, status: "AWAITING_PAYMENT" },
      data:
        status === "failed"
          ? { status: "PAYMENT_FAILED", failureCode: "payin_failed" }
          : { status: "PAYMENT_REFUNDED", failureCode: "payin_refunded" },
    });
  }

  /**
   * The Pix arrived when the payin's first leg completed; delivering the money to the producer, the
   * next leg, is what completes the payin (SPEC-014 9E).
   */
  private pixArrived(payload: Record<string, unknown>): boolean {
    const leg = payload.tracking_transaction;
    return (
      typeof leg === "object" &&
      leg !== null &&
      "step" in leg &&
      leg.step === "completed" &&
      !("status" in leg && leg.status === "failed")
    );
  }

  /** Written once and only while waiting: the status, and so the tickets, are left alone. */
  private async markPaymentReceived(
    transaction: Prisma.TransactionClient,
    payinId: string,
  ): Promise<void> {
    const marked = await transaction.purchase.updateMany({
      where: { externalPayinId: payinId, status: "AWAITING_PAYMENT", paymentReceivedAt: null },
      data: { paymentReceivedAt: new Date() },
    });
    if (marked.count === 0 && !(await this.purchaseExists(transaction, payinId))) {
      throw this.purchaseNotReady();
    }
  }

  private async purchaseExists(
    transaction: Prisma.TransactionClient,
    payinId: string,
  ): Promise<boolean> {
    return (await transaction.purchase.count({ where: { externalPayinId: payinId } })) > 0;
  }

  /** The payin id is stored right after its creation; a retry of the webhook finds it. */
  private purchaseNotReady(): ServiceUnavailableException {
    return new ServiceUnavailableException({
      code: "webhook_resource_not_ready",
      message: "The webhook resource is not available yet.",
    });
  }

  // The purchase, its tickets and payment.confirmed are written in one transaction (D-14).
  private async confirmPayment(
    transaction: Prisma.TransactionClient,
    purchase: Prisma.PurchaseGetPayload<Record<string, never>>,
  ): Promise<void> {
    const now = new Date();
    const updated = await transaction.purchase.updateMany({
      where: { id: purchase.id, status: "AWAITING_PAYMENT" },
      data: {
        status: "PAYMENT_CONFIRMED",
        paymentReceivedAt: purchase.paymentReceivedAt ?? now,
        paymentConfirmedAt: now,
      },
    });
    if (updated.count !== 1) {
      return;
    }

    const ticketIds = Array.from({ length: purchase.quantity }, () => randomUUID());
    await transaction.ticket.createMany({
      data: ticketIds.map((id) => ({
        id,
        purchaseId: purchase.id,
        producerId: purchase.producerId,
        eventId: purchase.eventId,
        ticketTypeId: purchase.ticketTypeId,
        ownerUserId: purchase.buyerUserId,
      })),
    });
    // Each ticket to the holder of its place in the order (SPEC-019 §5).
    await transaction.$executeRaw`
      UPDATE "ticket_holders"
      SET "ticket_id" = "issued"."id"
      FROM unnest(${ticketIds}::uuid[]) WITH ORDINALITY AS "issued"("id", "position")
      WHERE "ticket_holders"."purchase_id" = ${purchase.id}::uuid
        AND "ticket_holders"."position" = "issued"."position"
        AND "ticket_holders"."replaced_at" IS NULL
        AND "ticket_holders"."ticket_id" IS NULL
    `;
    await transaction.outboxEvent.createMany({
      data: [
        {
          deduplicationKey: `purchase:${purchase.id}:payment_confirmed:v1`,
          aggregateType: "purchase",
          aggregateId: purchase.id,
          eventType: "payment.confirmed",
          payload: { purchaseId: purchase.id },
        },
      ],
      skipDuplicates: true,
    });
  }

  private parsePayload(rawBody: Buffer): Record<string, unknown> {
    try {
      const value = JSON.parse(rawBody.toString("utf8")) as unknown;
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("invalid payload");
      }
      return value as Record<string, unknown>;
    } catch {
      throw new BadRequestException({
        code: "invalid_webhook_payload",
        message: "The webhook payload is invalid.",
      });
    }
  }

  private requiredString(object: Record<string, unknown>, key: string): string {
    const value = this.optionalString(object, key);
    if (value === undefined) {
      throw new BadRequestException({
        code: "invalid_webhook_payload",
        message: "The webhook payload is invalid.",
      });
    }
    return value;
  }

  private optionalString(object: Record<string, unknown>, key: string): string | undefined {
    const value = object[key];
    return typeof value === "string" && value.length > 0 && value.length <= 255 ? value : undefined;
  }

  private optionalDate(object: Record<string, unknown>, key: string): Date | null {
    const value = new Date(this.optionalString(object, key) ?? "");
    return Number.isNaN(value.getTime()) ? null : value;
  }

  private async markProcessed(
    transaction: Prisma.TransactionClient,
    providerMessageId: string,
  ): Promise<void> {
    await transaction.blindPayWebhookDelivery.update({
      where: { providerMessageId },
      data: { processedAt: new Date() },
    });
  }
}
