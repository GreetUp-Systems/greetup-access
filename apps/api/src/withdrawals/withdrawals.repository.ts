import { Prisma, TenantContextService } from "@access/database";
import { Injectable } from "@nestjs/common";

import { type BlindPayPayout } from "../common/blindpay/blindpay-payout.types";
import {
  payoutChanges,
  payoutIsNewer,
  type WithdrawalStatus,
} from "../common/blindpay/payout-changes";

export type WithdrawalRecord = Prisma.WithdrawalGetPayload<Record<string, never>>;

/** Quoted and not signed yet: replaced by the next quote. */
export const unsignedStatuses: WithdrawalStatus[] = ["QUOTED", "SIGNING"];
/** What the producer's list shows: everything BlindPay was asked for and did not refuse. */
const listedStatuses: WithdrawalStatus[] = [
  "SUBMITTING",
  "PROCESSING",
  "ON_HOLD",
  "COMPLETED",
  "FAILED",
  "REFUNDED",
];
const listSize = 50;
const replaceAttempts = 3;

export interface NewWithdrawal {
  blindPayCustomerId: string;
  externalQuoteId: string;
  quoteExpiresAt: Date;
  senderAmount: bigint;
  receiverAmount: bigint;
  commercialRate: number;
  blindpayRate: number;
}

/** Another withdrawal is with BlindPay, waiting for its answer (SPEC-011 W9). */
export class WithdrawalInProgressError extends Error {
  constructor() {
    super("withdrawal_in_progress");
    this.name = "WithdrawalInProgressError";
  }
}

@Injectable()
export class WithdrawalsRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  find(userId: string, id: string): Promise<WithdrawalRecord | null> {
    return this.tenantContext.withProducerContext(userId, (transaction, producerId) =>
      transaction.withdrawal.findFirst({ where: { id, producerId } }),
    );
  }

  findSubmitting(userId: string): Promise<WithdrawalRecord | null> {
    return this.tenantContext.withProducerContext(userId, (transaction, producerId) =>
      transaction.withdrawal.findFirst({ where: { producerId, status: "SUBMITTING" } }),
    );
  }

  list(userId: string): Promise<WithdrawalRecord[]> {
    return this.tenantContext.withProducerContext(userId, (transaction, producerId) =>
      transaction.withdrawal.findMany({
        where: { producerId, status: { in: listedStatuses } },
        orderBy: { createdAt: "desc" },
        take: listSize,
      }),
    );
  }

  /**
   * A new row for every quote: what the producer confirms by its id is what they saw. Two quotes at
   * once take turns, but a withdrawal already with BlindPay is never replaced.
   */
  async replaceOpen(userId: string, input: NewWithdrawal): Promise<WithdrawalRecord> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.tenantContext.withProducerContext(
          userId,
          async (transaction, producerId) => {
            await transaction.withdrawal.deleteMany({
              where: { producerId, status: { in: unsignedStatuses } },
            });
            return transaction.withdrawal.create({ data: { ...input, producerId } });
          },
        );
      } catch (error) {
        const taken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
        if (!taken) {
          throw error;
        }
        if (attempt === replaceAttempts || (await this.findSubmitting(userId)) !== null) {
          throw new WithdrawalInProgressError();
        }
      }
    }
  }

  /** The transaction to sign; null when another quote took the place of this one. */
  savePrepared(
    userId: string,
    id: string,
    prepared: { transactionXdr: string; transactionHash: string },
  ): Promise<WithdrawalRecord | null> {
    return this.change(userId, id, unsignedStatuses, {
      status: "SIGNING",
      preparedEnvelopeXdr: prepared.transactionXdr,
      transactionHash: prepared.transactionHash,
    });
  }

  /** Only one request passes from here to BlindPay, and what it sends is saved before (§6). */
  claimSubmission(
    userId: string,
    id: string,
    transactionHash: string,
    signedEnvelopeXdr: string,
  ): Promise<WithdrawalRecord | null> {
    return this.change(
      userId,
      id,
      ["SIGNING"],
      { status: "SUBMITTING", signedEnvelopeXdr, submittedAt: new Date() },
      { transactionHash },
    );
  }

  markNotSent(userId: string, id: string, failureCode: string): Promise<WithdrawalRecord | null> {
    return this.change(userId, id, ["SUBMITTING"], {
      status: "NOT_SENT",
      failureCode,
      settledAt: new Date(),
    });
  }

  /** What BlindPay answers about a withdrawal it already has, unless a newer version is saved. */
  applyPayout(
    userId: string,
    id: string,
    payout: BlindPayPayout,
  ): Promise<WithdrawalRecord | null> {
    return this.change(userId, id, undefined, payoutChanges(payout), payoutIsNewer(payout));
  }

  /** The producer's CPF as the Pix key, once; false when it was already there. */
  savePixAccount(
    userId: string,
    customerId: string,
    account: { externalBankAccountId: string; pixDocumentMasked: string },
  ): Promise<boolean> {
    return this.tenantContext.withProducerContext(userId, async (transaction, producerId) => {
      const saved = await transaction.blindPayCustomer.updateMany({
        where: { id: customerId, producerId, externalBankAccountId: null },
        data: account,
      });
      return saved.count === 1;
    });
  }

  private change(
    userId: string,
    id: string,
    from: WithdrawalStatus[] | undefined,
    data: Prisma.WithdrawalUpdateManyMutationInput,
    where: Prisma.WithdrawalWhereInput = {},
  ): Promise<WithdrawalRecord | null> {
    return this.tenantContext.withProducerContext(userId, async (transaction, producerId) => {
      const changed = await transaction.withdrawal.updateMany({
        where: {
          ...where,
          id,
          producerId,
          ...(from === undefined ? {} : { status: { in: from } }),
        },
        data,
      });
      return changed.count === 0
        ? null
        : transaction.withdrawal.findFirstOrThrow({ where: { id, producerId } });
    });
  }
}
