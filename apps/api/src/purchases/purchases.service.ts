import { createHash } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import {
  BlindPayAmountOutOfRangeError,
  BLINDPAY_GATEWAY,
  type BlindPayGateway,
  type BlindPayPayinQuote,
  BlindPayProviderError,
} from "../common/blindpay/blindpay.types";
import { HolderDocumentRepeatedError } from "../holders/holder-records";
import { parseHolder, purchaseHoldersSchema } from "../holders/holders.schemas";
import {
  type HolderField,
  type HolderInput,
  type HolderSuggestionView,
} from "../holders/holders.types";
import { type UserWithWallet, UsersRepository } from "../users/users.repository";
import {
  type CheckoutErrorCode,
  CheckoutError,
  type CheckoutListing,
  type PurchaseRecord,
  PurchasesRepository,
} from "./purchases.repository";
import { createPurchaseSchema, generatePixSchema, idempotencyKeySchema } from "./purchases.schemas";
import {
  PURCHASE_CHECKOUT_CONFIG,
  type PurchaseCheckoutConfig,
  type PurchaseStatusView,
  type PurchaseView,
} from "./purchases.types";

// Same window as committed_ticket_quantity(): after it an initiated purchase holds no stock.
const initiatedReservationMs = 10 * 60 * 1_000;
// A stored quote is reused only while it still has time for the payin call.
const quoteSafetyMarginMs = 30 * 1_000;
const operationalKycStatuses = new Set(["approved", "approved_rfi"]);

const checkoutErrors: Record<CheckoutErrorCode, () => HttpException> = {
  purchase_invalid_quantity: () =>
    new BadRequestException({ code: "invalid_purchase", message: "Quantity must be 1 to 10." }),
  ticket_type_not_found: () => ticketTypeNotAvailable(),
  purchase_idempotency_conflict: () =>
    new ConflictException({
      code: "idempotency_key_reused",
      message: "The Idempotency-Key was already used for a different purchase.",
    }),
  event_not_on_sale: () =>
    new ConflictException({ code: "event_not_on_sale", message: "The event is not on sale." }),
  purchase_above_maximum: () => purchaseAboveMaximum(),
  ticket_type_sold_out: () =>
    new ConflictException({
      code: "ticket_type_sold_out",
      message: "There are not enough tickets left of this type.",
    }),
};

// The Pix range is in dollars at the current rate (D-26): a rate outside the margin of the minimum
// ticket price or of the order ceiling lands here, and the buyer chooses again.
function purchaseBelowMinimum(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: "purchase_below_minimum",
    message: "The order is below the minimum Pix accepts right now.",
  });
}

function purchaseAboveMaximum(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: "purchase_above_maximum",
    message: "The order is above the maximum Pix accepts.",
  });
}

function purchaseNotFound(): NotFoundException {
  return new NotFoundException({
    code: "purchase_not_found",
    message: "The purchase does not exist.",
  });
}

function purchaseExpired(): ConflictException {
  return new ConflictException({
    code: "purchase_expired",
    message: "The reservation expired. Start a new purchase.",
  });
}

function ticketTypeNotAvailable(): NotFoundException {
  return new NotFoundException({
    code: "ticket_type_not_available",
    message: "The ticket type is not available for sale.",
  });
}

@Injectable()
export class PurchasesService {
  constructor(
    private readonly users: UsersRepository,
    private readonly purchases: PurchasesRepository,
    @Inject(BLINDPAY_GATEWAY) private readonly blindPay: BlindPayGateway,
    @Inject(PURCHASE_CHECKOUT_CONFIG) private readonly config: PurchaseCheckoutConfig,
  ) {}

  async create(
    principal: AuthenticatedPrincipal,
    body: unknown,
    clientIdempotencyKey: string | undefined,
  ): Promise<PurchaseView> {
    const idempotencyKey = this.parseIdempotencyKey(clientIdempotencyKey);
    const input = createPurchaseSchema.safeParse(body);
    if (!input.success) {
      throw new BadRequestException({
        code: "invalid_purchase",
        message: "The request body is invalid.",
        fields: [...new Set(input.error.issues.map((issue) => issue.path.join(".")))],
      });
    }
    const userId = await this.requireUserId(principal);

    const listing = await this.purchases.listing(userId, input.data.ticketTypeId);
    if (listing === null) {
      throw ticketTypeNotAvailable();
    }
    const destinationWalletId = this.salesDestination(listing);
    if (listing.unitPriceCents * input.data.quantity > this.config.maxTotalCents) {
      throw purchaseAboveMaximum();
    }

    const reservation = await this.withCheckoutErrors(() =>
      this.purchases.reserve(userId, input.data.ticketTypeId, input.data.quantity, idempotencyKey),
    );
    const purchase = await this.requirePurchase(userId, reservation.purchaseId);

    if (purchase.status !== "INITIATED") {
      return this.toView(purchase);
    }
    // A retry after the reservation lapsed must not quote a purchase without guaranteed stock.
    if (this.reservationExpired(purchase)) {
      return this.toView(
        await this.purchases.markFailed(userId, purchase.id, "reservation_expired"),
      );
    }

    // Step 1 of 2 (SPEC-005 §9): reserve and quote, so the buyer sees the fee before the Pix.
    await this.withProviderErrors(userId, purchase, () =>
      this.ensureQuote(userId, purchase, destinationWalletId),
    );
    return this.toView(await this.requirePurchase(userId, purchase.id));
  }

  /** Who uses each ticket, before the payment (SPEC-019 T1): always the whole list. */
  async saveHolders(
    principal: AuthenticatedPrincipal,
    purchaseId: string,
    body: unknown,
  ): Promise<PurchaseView> {
    const input = purchaseHoldersSchema.safeParse(body);
    if (!input.success) {
      throw this.invalidHolders([]);
    }
    const userId = await this.requireUserId(principal);
    const current = await this.purchases.find(userId, purchaseId);
    if (current === null) {
      throw purchaseNotFound();
    }
    if (current.status === "INITIATED" && this.reservationExpired(current)) {
      await this.purchases.markFailed(userId, current.id, "reservation_expired");
      throw purchaseExpired();
    }
    try {
      const purchase = await this.purchases.saveHolders(userId, purchaseId, (locked) => {
        if (locked.status !== "INITIATED") {
          throw new ConflictException({
            code: "purchase_holders_locked",
            message: "The holders can only change here before the Pix is created.",
          });
        }
        return this.readHolders(locked, input.data.holders);
      });
      return this.toView(purchase);
    } catch (error) {
      if (error instanceof HolderDocumentRepeatedError) {
        throw new ConflictException({
          code: "holder_document_repeated",
          message: "The CPF is already in another ticket of this event.",
          positions: error.positions,
        });
      }
      throw error;
    }
  }

  async holderSuggestion(principal: AuthenticatedPrincipal): Promise<HolderSuggestionView> {
    const user = await this.requireUser(principal);
    const email = user.email.toLowerCase();
    const name = await this.purchases.lastOwnName(user.id, email);
    return { firstName: name?.firstName ?? null, lastName: name?.lastName ?? null, email };
  }

  /**
   * Step 2 of 2 (SPEC-005 §9): creates the Pix with the quoted total the buyer confirmed. An
   * expired quote is replaced; a different total is refused so nothing is charged unseen.
   */
  async generatePix(
    principal: AuthenticatedPrincipal,
    purchaseId: string,
    body: unknown,
  ): Promise<PurchaseView> {
    const input = generatePixSchema.safeParse(body);
    if (!input.success) {
      throw new BadRequestException({
        code: "invalid_purchase_pix",
        message: "The request body is invalid.",
      });
    }
    const userId = await this.requireUserId(principal);
    const purchase = await this.purchases.find(userId, purchaseId);
    if (purchase === null) {
      throw purchaseNotFound();
    }
    if (purchase.status === "PAYMENT_FAILED" || purchase.status === "PAYMENT_REFUNDED") {
      throw new ConflictException({
        code: "purchase_not_payable",
        message: "This purchase can no longer be paid.",
      });
    }
    if (purchase.status !== "INITIATED") {
      return this.toView(purchase);
    }
    if (this.reservationExpired(purchase)) {
      await this.purchases.markFailed(userId, purchase.id, "reservation_expired");
      throw purchaseExpired();
    }
    this.assertHolders(purchase);

    const listing = await this.purchases.listing(userId, purchase.ticketTypeId);
    if (listing === null) {
      throw ticketTypeNotAvailable();
    }
    const destinationWalletId = this.salesDestination(listing);

    return this.withProviderErrors(userId, purchase, async () => {
      const quoteId = await this.ensureQuote(userId, purchase, destinationWalletId);
      const quoted = await this.requirePurchase(userId, purchase.id);
      if (quoted.totalCents !== input.data.expectedTotalCents) {
        throw new ConflictException({
          code: "purchase_total_changed",
          message: "The total changed. Confirm the new total to continue.",
          purchase: this.toView(quoted),
        });
      }
      const payin = await this.blindPay.createPayin(
        quoteId,
        this.hashKey(`payin:${purchase.id}:${quoteId}`),
      );
      return this.toView(await this.purchases.markAwaitingPayment(userId, purchase.id, payin));
    });
  }

  async get(principal: AuthenticatedPrincipal, purchaseId: string): Promise<PurchaseView> {
    const userId = await this.requireUserId(principal);
    const purchase = await this.purchases.find(userId, purchaseId);
    if (purchase === null) {
      throw purchaseNotFound();
    }
    return this.toView(purchase);
  }

  /** Retryable provider errors keep the purchase initiated; final ones release the reservation. */
  private async withProviderErrors<T>(
    userId: string,
    purchase: PurchaseRecord,
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof BlindPayProviderError)) {
        throw error;
      }
      if (error instanceof BlindPayAmountOutOfRangeError) {
        await this.purchases.markFailed(userId, purchase.id, `amount_${error.direction}`);
        throw error.direction === "below_minimum" ? purchaseBelowMinimum() : purchaseAboveMaximum();
      }
      if (error.retryable) {
        // The purchase stays initiated, so repeating the call resumes it.
        throw new ServiceUnavailableException({
          code: "payment_provider_unavailable",
          message: "The payment provider is temporarily unavailable. Try again.",
        });
      }
      const failureCode = `${error.operation}:${error.providerCode ?? error.statusCode ?? "error"}`;
      await this.purchases.markFailed(userId, purchase.id, failureCode);
      throw new UnprocessableEntityException({
        code: "payment_rejected",
        message: "The payment could not be created for this purchase.",
      });
    }
  }

  private reservationExpired(purchase: PurchaseRecord): boolean {
    return Date.now() >= this.reservedUntil(purchase).getTime();
  }

  private reservedUntil(purchase: PurchaseRecord): Date {
    return new Date(purchase.createdAt.getTime() + initiatedReservationMs);
  }

  private readHolders(purchase: PurchaseRecord, values: unknown[]): HolderInput[] {
    if (values.length !== purchase.quantity) {
      throw this.invalidHolders([]);
    }
    const holders: HolderInput[] = [];
    const errors: Array<{ position: number; field: HolderField }> = [];
    values.forEach((value, index) => {
      const read = parseHolder(value, purchase.event.requiresHolderDocument);
      if ("holder" in read) {
        holders.push(read.holder);
      } else {
        errors.push(...read.wrong.map((field) => ({ position: index + 1, field })));
      }
    });
    if (errors.length > 0) {
      throw this.invalidHolders(errors);
    }
    return holders;
  }

  private invalidHolders(
    errors: Array<{ position: number; field: HolderField }>,
  ): BadRequestException {
    return new BadRequestException({
      code: "invalid_holders",
      message: "Send one valid holder for each ticket of the purchase.",
      errors,
    });
  }

  // No Pix without every holder (SPEC-019 T1). The purchase screen only asks for them in 19B; until
  // then this holds for the events that ask for the CPF, so the sales of today keep working.
  private assertHolders(purchase: PurchaseRecord): void {
    const { requiresHolderDocument } = purchase.event;
    const complete =
      purchase.holders.length === purchase.quantity &&
      (!requiresHolderDocument || purchase.holders.every(({ document }) => document !== null));
    if (requiresHolderDocument && !complete) {
      throw new ConflictException({
        code: "purchase_holders_missing",
        message: "Inform the holder of every ticket before the payment.",
      });
    }
  }

  private async requirePurchase(userId: string, purchaseId: string): Promise<PurchaseRecord> {
    const purchase = await this.purchases.find(userId, purchaseId);
    if (purchase === null) {
      throw new ServiceUnavailableException({
        code: "purchase_unavailable",
        message: "The purchase is temporarily unavailable.",
      });
    }
    return purchase;
  }

  private async ensureQuote(
    userId: string,
    purchase: PurchaseRecord,
    destinationWalletId: string,
  ): Promise<string> {
    if (
      purchase.externalQuoteId !== null &&
      purchase.quoteExpiresAt !== null &&
      purchase.quoteExpiresAt.getTime() - Date.now() > quoteSafetyMarginMs
    ) {
      return purchase.externalQuoteId;
    }

    const quote = await this.blindPay.createPayinQuote(
      {
        blockchainWalletId: destinationWalletId,
        requestAmountCents: purchase.subtotalCents,
        token: this.config.token,
        partnerFeeId: this.config.partnerFeeId,
      },
      this.hashKey(`quote:${purchase.id}:${Date.now()}`),
    );
    this.assertQuoteCoversSubtotal(quote, purchase.subtotalCents);
    await this.purchases.recordQuote(userId, purchase.id, quote, purchase.subtotalCents);
    return quote.id;
  }

  // With cover_fees the buyer pays the fees on top of the ticket price (SPEC-005 §9).
  private assertQuoteCoversSubtotal(quote: BlindPayPayinQuote, subtotalCents: number): void {
    if (!Number.isInteger(quote.senderAmount) || quote.senderAmount < subtotalCents) {
      throw new BlindPayProviderError("create_payin_quote_unexpected_amount", false);
    }
  }

  private salesDestination(listing: CheckoutListing): string {
    const ready =
      listing.stellarStatus === "active" &&
      listing.customerCreationStatus === "created" &&
      operationalKycStatuses.has(listing.kycStatus ?? "") &&
      listing.blockchainWalletId !== null;
    if (!ready || listing.blockchainWalletId === null) {
      throw new ConflictException({
        code: "producer_not_ready_for_sales",
        message: "The event cannot receive payments right now.",
      });
    }
    return listing.blockchainWalletId;
  }

  private async withCheckoutErrors<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof CheckoutError) {
        throw checkoutErrors[error.code]();
      }
      throw error;
    }
  }

  private async requireUserId(principal: AuthenticatedPrincipal): Promise<string> {
    return (await this.requireUser(principal)).id;
  }

  private async requireUser(principal: AuthenticatedPrincipal): Promise<UserWithWallet> {
    const user = await this.users.findByPrivyUserId(principal.privyUserId);
    if (user === null || user.wallet === null) {
      throw new NotFoundException({
        code: "account_not_bootstrapped",
        message: "The authenticated account has not been bootstrapped.",
      });
    }
    return user;
  }

  private parseIdempotencyKey(value: string | undefined): string {
    const parsed = idempotencyKeySchema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "invalid_idempotency_key",
        message: "Idempotency-Key must be a UUID.",
      });
    }
    return parsed.data;
  }

  private hashKey(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }

  private toView(purchase: PurchaseRecord): PurchaseView {
    const status = purchase.status.toLowerCase() as PurchaseStatusView;
    return {
      id: purchase.id,
      status,
      eventId: purchase.eventId,
      ticketTypeId: purchase.ticketTypeId,
      event: {
        slug: purchase.event.slug,
        name: purchase.event.name,
        startsAt: purchase.event.startsAt.toISOString(),
        endsAt: purchase.event.endsAt?.toISOString() ?? null,
        venueName: purchase.event.venueName,
        address: purchase.event.address,
      },
      ticketType: { id: purchase.ticketType.id, name: purchase.ticketType.name },
      quantity: purchase.quantity,
      unitPriceCents: purchase.unitPriceCents,
      subtotalCents: purchase.subtotalCents,
      serviceFeeCents: purchase.serviceFeeCents,
      totalCents: purchase.totalCents,
      pixCode: status === "awaiting_payment" ? purchase.pixCode : null,
      paymentReceived: purchase.paymentReceivedAt !== null,
      createdAt: purchase.createdAt.toISOString(),
      reservedUntil: status === "initiated" ? this.reservedUntil(purchase).toISOString() : null,
      requiresHolderDocument: purchase.event.requiresHolderDocument,
      holders: purchase.holders.map(({ firstName, lastName, email, document }) => ({
        firstName,
        lastName,
        email,
        document,
      })),
      tickets: purchase.tickets.map((ticket) => ({
        id: ticket.id,
        status: ticket.status === "ISSUED" ? "issued" : "pending_mint",
        tokenId: ticket.tokenId,
      })),
    };
  }
}
