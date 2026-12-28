import { createHash, randomUUID } from "node:crypto";

import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  type HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { type z } from "zod";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import {
  BLINDPAY_PAYOUT_GATEWAY,
  type BlindPayPayoutGateway,
  type BlindPayPayoutQuote,
} from "../common/blindpay/blindpay-payout.types";
import {
  BlindPayAmountOutOfRangeError,
  BlindPayProviderError,
} from "../common/blindpay/blindpay.types";
import {
  STELLAR_PAYMENT_GATEWAY,
  type StellarPaymentGateway,
  UnexpectedPaymentError,
} from "../common/stellar/stellar-payment.types";
import {
  STELLAR_GATEWAY,
  type StellarGateway,
  StellarProviderError,
} from "../common/stellar/stellar.types";
import { parseCpf } from "../holders/cpf";
import { ProducersRepository } from "../producers/producers.repository";
import { UsersRepository } from "../users/users.repository";
import { maskCpf, matchesVerifiedDocument } from "./pix-document";
import {
  WithdrawalInProgressError,
  type WithdrawalRecord,
  WithdrawalsRepository,
} from "./withdrawals.repository";
import { newWithdrawalSchema, pixAccountSchema, signatureSchema } from "./withdrawals.schemas";
import {
  type AuthorizationView,
  type BalanceView,
  type WithdrawalStatusView,
  type WithdrawalView,
} from "./withdrawals.types";

export const WITHDRAWAL_ASSET = Symbol("WITHDRAWAL_ASSET");

/** US$ 10: BlindPay's minimum for a Pix in production, kept in every environment (SPEC-011 W6). */
export const minimumWithdrawalCents = 1_000;
const maximumWithdrawalCents = 1_000_000;
// The rate is asked for at least US$ 5; ten also give the rate when the balance is below that.
const rateSampleCents = 1_000;
// A quote is signed only while there is time for BlindPay to take it.
const quoteSafetyMarginMs = 30 * 1_000;
// How long the request to BlindPay may still be on its way before another read asks again.
const submissionLeaseMs = 40 * 1_000;
// The longest BlindPay's transaction is valid, and a minute for the clocks.
const transactionValidityMs = 6 * 60 * 1_000;
const operationalKycStatuses = new Set(["APPROVED", "APPROVED_RFI"]);
const openStatuses = new Set<WithdrawalRecord["status"]>(["PROCESSING", "ON_HOLD"]);
const belowMinimumCodes = new Set([
  "PAYOUTS_AMOUNT_BELOW_MINIMUM",
  "QUOTES_AMOUNT_BELOW_PROVIDER_MINIMUM",
]);

/** A producer BlindPay verified, whose wallet is registered there: who can withdraw. */
interface WithdrawalContext {
  userId: string;
  address: string;
  customerId: string;
  externalCustomerId: string;
  bankAccountId: string | null;
  pixDocument: string | null;
}

/**
 * The producer's balance and its withdrawal by Pix (SPEC-011). The money is already the producer's,
 * in their wallet: the API quotes, checks what BlindPay asks to sign, and hands the signed transaction
 * to BlindPay, which creates the payout and sends it. Nothing here sends it to the network (W7).
 */
@Injectable()
export class WithdrawalsService {
  private readonly logger = new Logger(WithdrawalsService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly producers: ProducersRepository,
    private readonly withdrawals: WithdrawalsRepository,
    @Inject(BLINDPAY_PAYOUT_GATEWAY) private readonly blindPay: BlindPayPayoutGateway,
    @Inject(STELLAR_PAYMENT_GATEWAY) private readonly payments: StellarPaymentGateway,
    @Inject(STELLAR_GATEWAY) private readonly stellar: Pick<StellarGateway, "getTransactionStatus">,
    @Inject(WITHDRAWAL_ASSET) private readonly token: string,
  ) {}

  async balance(principal: AuthenticatedPrincipal): Promise<BalanceView> {
    const { address, context } = await this.readProducer(principal);
    const dollarCents = await this.balanceCents(address);
    const rate = await this.rate(dollarCents);
    return {
      dollarCents,
      estimatedCents: rate === null ? null : Math.floor((dollarCents * rate.quotation) / 100),
      receivableCents: rate?.receivableCents ?? null,
      rate: rate === null ? null : rate.quotation / 100,
      minimumDollarCents: minimumWithdrawalCents,
      pixDocument: context?.pixDocument ?? null,
      withdrawals: context === null ? "paused" : "available",
    };
  }

  /** The producer's own CPF as the Pix key, compared with the one BlindPay verified (W1). */
  async savePixAccount(
    principal: AuthenticatedPrincipal,
    body: unknown,
  ): Promise<{ pixDocument: string }> {
    const context = await this.requireContext(principal);
    const parsed = pixAccountSchema.safeParse(body);
    const document = parsed.success ? parseCpf(parsed.data.document) : null;
    if (document === null) {
      throw new BadRequestException({
        code: "invalid_document",
        message: "The document is not a valid CPF.",
      });
    }
    const pixDocument = maskCpf(document);
    if (context.bankAccountId !== null) {
      if (context.pixDocument !== pixDocument) {
        throw this.documentMismatch();
      }
      return { pixDocument };
    }

    const shown = await this.ask(() =>
      this.blindPay.getCustomerDocument(context.externalCustomerId),
    );
    const matches = matchesVerifiedDocument(document, shown);
    if (matches === null) {
      this.logger.error(
        `BlindPay shows no document to compare for customer ${context.customerId}.`,
      );
      throw new ServiceUnavailableException({
        code: "document_check_unavailable",
        message: "The document cannot be compared with the verified one.",
      });
    }
    if (!matches) {
      throw this.documentMismatch();
    }

    const account = await this.ask(() =>
      this.blindPay.createPixAccount(
        { customerId: context.externalCustomerId, pixKey: document },
        this.hashKey(`pix-account:${context.customerId}`),
      ),
    );
    await this.withdrawals.savePixAccount(context.userId, context.customerId, {
      externalBankAccountId: account.id,
      pixDocumentMasked: pixDocument,
    });
    return { pixDocument };
  }

  async quote(principal: AuthenticatedPrincipal, body: unknown): Promise<WithdrawalView> {
    const context = await this.requireContext(principal);
    const input = this.parse(newWithdrawalSchema, body, "invalid_withdrawal");
    const { bankAccountId } = context;
    if (bankAccountId === null) {
      throw new ConflictException({
        code: "pix_account_missing",
        message: "The producer has not confirmed the CPF that receives the Pix.",
      });
    }
    if ((await this.settleSubmitting(context)) !== null) {
      throw this.inProgress();
    }

    const balance = await this.balanceCents(context.address);
    if (balance < minimumWithdrawalCents) {
      throw this.refuse("below_minimum");
    }
    const everything = "all" in input;
    const quote = await this.requestQuote({
      bankAccountId,
      side: everything ? "sender" : "receiver",
      requestAmountCents: everything ? balance : input.receiveCents,
      token: this.token,
    });
    if (quote.senderAmount < minimumWithdrawalCents) {
      throw this.refuse("below_minimum");
    }
    if (quote.senderAmount > balance) {
      throw this.refuse("insufficient_balance");
    }

    try {
      return this.toView(
        await this.withdrawals.replaceOpen(context.userId, {
          blindPayCustomerId: context.customerId,
          externalQuoteId: quote.id,
          quoteExpiresAt: quote.expiresAt,
          senderAmount: BigInt(quote.senderAmount),
          receiverAmount: BigInt(quote.receiverAmount),
          commercialRate: quote.commercialQuotation,
          blindpayRate: quote.blindpayQuotation,
        }),
      );
    } catch (error) {
      throw error instanceof WithdrawalInProgressError ? this.inProgress() : error;
    }
  }

  /** BlindPay's transaction, checked against the quote, for the producer's wallet to sign (W8). */
  async authorize(principal: AuthenticatedPrincipal, id: string): Promise<AuthorizationView> {
    const context = await this.requireContext(principal);
    const withdrawal = await this.requireWithdrawal(context.userId, id);
    if (withdrawal.status !== "QUOTED" && withdrawal.status !== "SIGNING") {
      throw this.inProgress();
    }
    this.assertQuoteAlive(withdrawal);

    const transactionXdr = await this.ask(() =>
      this.blindPay.prepareStellarPayout({
        quoteId: withdrawal.externalQuoteId,
        address: context.address,
      }),
    );
    const prepared = this.checkPayment(withdrawal, context.address, transactionXdr);
    const saved = await this.withdrawals.savePrepared(context.userId, withdrawal.id, prepared);
    if (saved === null) {
      throw this.stale();
    }
    return { withdrawal: this.toView(saved), hashToSign: prepared.transactionHash };
  }

  /** The browser's signature (D-28): sealed with the network fee paid by Access, given to BlindPay. */
  async submitSignature(
    principal: AuthenticatedPrincipal,
    id: string,
    body: unknown,
  ): Promise<WithdrawalView> {
    const context = await this.requireContext(principal);
    const input = this.parse(signatureSchema, body, "invalid_signature");
    const withdrawal = await this.requireWithdrawal(context.userId, id);
    if (withdrawal.transactionHash !== input.hash) {
      throw this.stale();
    }
    if (withdrawal.status !== "SIGNING" || withdrawal.preparedEnvelopeXdr === null) {
      // The same signature again: a second tap, or an answer that got lost.
      return this.toView(withdrawal);
    }
    this.assertQuoteAlive(withdrawal);

    const signedEnvelopeXdr = this.seal(
      { transactionXdr: withdrawal.preparedEnvelopeXdr, transactionHash: input.hash },
      context.address,
      input.signature,
    );
    const claimed = await this.withdrawals.claimSubmission(
      context.userId,
      withdrawal.id,
      input.hash,
      signedEnvelopeXdr,
    );
    if (claimed === null) {
      const current = await this.withdrawals.find(context.userId, withdrawal.id);
      if (current === null || current.transactionHash !== input.hash) {
        throw this.stale();
      }
      return this.toView(current);
    }
    return this.toView(await this.submit(context, claimed));
  }

  async list(principal: AuthenticatedPrincipal): Promise<WithdrawalView[]> {
    const { userId, context } = await this.readProducer(principal);
    if (context !== null) {
      await this.settleSubmitting(context);
    }
    return (await this.withdrawals.list(userId)).map((withdrawal) => this.toView(withdrawal));
  }

  async read(principal: AuthenticatedPrincipal, id: string): Promise<WithdrawalView> {
    const { userId, context } = await this.readProducer(principal);
    const withdrawal = await this.requireWithdrawal(userId, id);
    if (context !== null && this.isSubmissionLate(withdrawal)) {
      return this.toView(await this.submit(context, withdrawal));
    }
    if (withdrawal.externalPayoutId !== null && openStatuses.has(withdrawal.status)) {
      return this.toView(await this.refresh(userId, withdrawal, withdrawal.externalPayoutId));
    }
    return this.toView(withdrawal);
  }

  /**
   * Asks BlindPay for the payout. The same key and the same body on every try, so an answer that got
   * lost never becomes a second withdrawal (SPEC-011 §6). It ends as not sent only when BlindPay
   * refused it, or never answered and the transaction expired, and neither BlindPay nor the network
   * has it.
   */
  private async submit(
    context: WithdrawalContext,
    withdrawal: WithdrawalRecord,
  ): Promise<WithdrawalRecord> {
    if (withdrawal.signedEnvelopeXdr === null || withdrawal.transactionHash === null) {
      return withdrawal;
    }
    try {
      const payout = await this.blindPay.createStellarPayout(
        {
          quoteId: withdrawal.externalQuoteId,
          address: context.address,
          signedTransaction: withdrawal.signedEnvelopeXdr,
        },
        this.hashKey(`payout:${withdrawal.id}`),
      );
      return await this.apply(context.userId, withdrawal, payout);
    } catch (error) {
      if (!(error instanceof BlindPayProviderError)) {
        throw error;
      }
      // Without an explicit answer, or while the first request is still running, it may exist.
      const unanswered =
        error.providerCode !== "QUOTES_ALREADY_USED" &&
        (error.retryable || error.statusCode === undefined || error.statusCode === 409);
      if (!unanswered) {
        return this.settleRefusal(context, withdrawal, error.providerCode ?? "payout_refused");
      }
      return this.isTransactionOver(withdrawal)
        ? this.settleRefusal(context, withdrawal, "payout_unanswered")
        : withdrawal;
    }
  }

  private async settleRefusal(
    context: WithdrawalContext,
    withdrawal: WithdrawalRecord,
    code: string,
  ): Promise<WithdrawalRecord> {
    try {
      const existing = await this.blindPay.findPayoutByQuote(
        context.externalCustomerId,
        withdrawal.externalQuoteId,
      );
      if (existing !== null) {
        return await this.apply(context.userId, withdrawal, existing);
      }
      const onNetwork =
        withdrawal.transactionHash === null
          ? "not_found"
          : await this.stellar.getTransactionStatus(withdrawal.transactionHash);
      if (onNetwork === "success") {
        this.logger.error(
          `Withdrawal ${withdrawal.id} left the wallet and BlindPay has no payout for it (${code}).`,
        );
        return withdrawal;
      }
    } catch (error) {
      if (error instanceof BlindPayProviderError || error instanceof StellarProviderError) {
        return withdrawal;
      }
      throw error;
    }
    return (
      (await this.withdrawals.markNotSent(context.userId, withdrawal.id, code.slice(0, 80))) ??
      this.requireWithdrawal(context.userId, withdrawal.id)
    );
  }

  /** Prepared before the quote expired and valid for five minutes, the transaction can no longer land. */
  private isTransactionOver(withdrawal: WithdrawalRecord): boolean {
    return withdrawal.quoteExpiresAt.getTime() + transactionValidityMs < Date.now();
  }

  /** The withdrawal still without BlindPay's answer, after asking again; null when there is none. */
  private async settleSubmitting(context: WithdrawalContext): Promise<WithdrawalRecord | null> {
    const waiting = await this.withdrawals.findSubmitting(context.userId);
    if (waiting === null || !this.isSubmissionLate(waiting)) {
      return waiting;
    }
    const settled = await this.submit(context, waiting);
    return settled.status === "SUBMITTING" ? settled : null;
  }

  private isSubmissionLate(withdrawal: WithdrawalRecord): boolean {
    return (
      withdrawal.status === "SUBMITTING" &&
      withdrawal.submittedAt !== null &&
      withdrawal.submittedAt.getTime() < Date.now() - submissionLeaseMs
    );
  }

  /** A read also asks BlindPay, for a webhook that never came. Its failure keeps what is saved. */
  private async refresh(
    userId: string,
    withdrawal: WithdrawalRecord,
    payoutId: string,
  ): Promise<WithdrawalRecord> {
    try {
      return await this.apply(userId, withdrawal, await this.blindPay.getPayout(payoutId));
    } catch (error) {
      if (error instanceof BlindPayProviderError) {
        return withdrawal;
      }
      throw error;
    }
  }

  private async apply(
    userId: string,
    withdrawal: WithdrawalRecord,
    payout: Parameters<WithdrawalsRepository["applyPayout"]>[2],
  ): Promise<WithdrawalRecord> {
    const applied = await this.withdrawals.applyPayout(userId, withdrawal.id, payout);
    if (applied?.status === "FAILED" && withdrawal.status !== "FAILED") {
      // The money stays with BlindPay and does not come back by itself (§3): someone has to ask.
      this.logger.error(`Withdrawal ${withdrawal.id} failed at BlindPay as payout ${payout.id}.`);
    }
    return applied ?? this.requireWithdrawal(userId, withdrawal.id);
  }

  private checkPayment(withdrawal: WithdrawalRecord, address: string, transactionXdr: string) {
    try {
      return this.payments.checkPayment({
        transactionXdr,
        address,
        amountCents: withdrawal.senderAmount,
      });
    } catch (error) {
      if (error instanceof UnexpectedPaymentError) {
        this.logger.error(
          `BlindPay prepared an unexpected payment for withdrawal ${withdrawal.id}: ${error.reason}.`,
        );
        throw new BadGatewayException({
          code: "withdrawal_payment_unexpected",
          message: "The payment to sign is not the quoted one.",
        });
      }
      throw error;
    }
  }

  private seal(
    prepared: { transactionXdr: string; transactionHash: string },
    address: string,
    signature: string,
  ): string {
    try {
      return this.payments.sealPayment(prepared, address, signature);
    } catch (error) {
      if (error instanceof UnexpectedPaymentError) {
        throw this.invalid("invalid_signature");
      }
      throw error;
    }
  }

  private async requestQuote(
    input: Parameters<BlindPayPayoutGateway["createPayoutQuote"]>[0],
  ): Promise<BlindPayPayoutQuote> {
    try {
      return await this.blindPay.createPayoutQuote(input, randomUUID());
    } catch (error) {
      if (error instanceof BlindPayAmountOutOfRangeError) {
        throw this.refuse(error.direction);
      }
      if (error instanceof BlindPayProviderError) {
        if (belowMinimumCodes.has(error.providerCode ?? "")) {
          throw this.refuse("below_minimum");
        }
        // The range without its numbers: US$ 10 is about R$ 50, and the maximum is far above R$ 100.
        if (error.providerCode === "LIMITS_AMOUNT_OUT_OF_RANGE") {
          throw this.refuse(input.requestAmountCents < 10_000 ? "below_minimum" : "above_maximum");
        }
        if (error.providerCode === "LIMITS_VOLUME_EXCEEDED") {
          throw this.refuse("above_maximum");
        }
      }
      throw this.providerFailure(error);
    }
  }

  private async rate(
    dollarCents: number,
  ): Promise<{ quotation: number; receivableCents: number | null } | null> {
    const reachesMinimum = dollarCents >= minimumWithdrawalCents;
    try {
      const rate = await this.blindPay.getPayoutRate({
        token: this.token,
        amountCents: reachesMinimum
          ? Math.min(dollarCents, maximumWithdrawalCents)
          : rateSampleCents,
      });
      return {
        quotation: rate.commercialQuotation,
        receivableCents: reachesMinimum ? Math.floor(rate.resultAmount) : null,
      };
    } catch (error) {
      if (error instanceof BlindPayProviderError) {
        return null;
      }
      throw error;
    }
  }

  /** Never zero because the network did not answer: the producer would think the money is gone. */
  private async balanceCents(address: string): Promise<number> {
    try {
      return Number(await this.payments.getBalanceCents(address));
    } catch (error) {
      if (error instanceof StellarProviderError) {
        throw new ServiceUnavailableException({
          code: "balance_unavailable",
          message: "The balance cannot be read right now.",
        });
      }
      throw error;
    }
  }

  private async readProducer(
    principal: AuthenticatedPrincipal,
  ): Promise<{ userId: string; address: string; context: WithdrawalContext | null }> {
    const user = await this.users.findByPrivyUserId(principal.privyUserId);
    if (user === null || user.wallet === null) {
      throw new NotFoundException({
        code: "account_not_bootstrapped",
        message: "The authenticated account has not been bootstrapped.",
      });
    }
    const producer = await this.producers.findByUserId(user.id);
    if (producer === null) {
      throw new NotFoundException({
        code: "producer_not_found",
        message: "The authenticated account does not have a producer profile.",
      });
    }
    const address = user.wallet.stellarAddress;
    const customer = producer.blindPayCustomers[0];
    const context =
      customer === undefined ||
      customer.creationStatus !== "CREATED" ||
      customer.externalCustomerId === null ||
      customer.externalBlockchainWalletId === null ||
      !operationalKycStatuses.has(customer.kycStatus ?? "")
        ? null
        : {
            userId: user.id,
            address,
            customerId: customer.id,
            externalCustomerId: customer.externalCustomerId,
            bankAccountId: customer.externalBankAccountId,
            pixDocument: customer.pixDocumentMasked,
          };
    return { userId: user.id, address, context };
  }

  private async requireContext(principal: AuthenticatedPrincipal): Promise<WithdrawalContext> {
    const { context } = await this.readProducer(principal);
    if (context === null) {
      throw new ConflictException({
        code: "withdrawals_paused",
        message: "The producer's account at BlindPay cannot withdraw right now.",
      });
    }
    return context;
  }

  private async requireWithdrawal(userId: string, id: string): Promise<WithdrawalRecord> {
    const withdrawal = await this.withdrawals.find(userId, id);
    if (withdrawal === null) {
      throw new NotFoundException({
        code: "withdrawal_not_found",
        message: "The withdrawal does not exist.",
      });
    }
    return withdrawal;
  }

  private assertQuoteAlive(withdrawal: WithdrawalRecord): void {
    if (withdrawal.quoteExpiresAt.getTime() - Date.now() < quoteSafetyMarginMs) {
      throw new ConflictException({
        code: "quote_expired",
        message: "The quote expired: ask for another one before confirming.",
      });
    }
  }

  private async ask<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      throw this.providerFailure(error);
    }
  }

  private providerFailure(error: unknown): unknown {
    if (!(error instanceof BlindPayProviderError)) {
      return error;
    }
    if (error.providerCode === "QUOTES_EXPIRED") {
      return new ConflictException({ code: "quote_expired", message: "The quote expired." });
    }
    const body = { code: "withdrawal_provider_unavailable", message: "BlindPay did not answer." };
    return error.retryable
      ? new ServiceUnavailableException(body)
      : new BadGatewayException({ ...body, message: "BlindPay refused the request." });
  }

  private parse<T extends z.ZodTypeAny>(schema: T, body: unknown, code: string): z.output<T> {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw this.invalid(code);
    }
    return parsed.data as z.output<T>;
  }

  private invalid(code: string): HttpException {
    return new BadRequestException({ code, message: "The request is not valid." });
  }

  private refuse(code: "below_minimum" | "above_maximum" | "insufficient_balance"): HttpException {
    return new UnprocessableEntityException({
      code,
      message: "The amount cannot be withdrawn.",
      minimumDollarCents: minimumWithdrawalCents,
    });
  }

  private documentMismatch(): HttpException {
    return new ConflictException({
      code: "document_mismatch",
      message: "The CPF is not the one of the verification.",
    });
  }

  private inProgress(): HttpException {
    return new ConflictException({
      code: "withdrawal_in_progress",
      message: "Another withdrawal is still being sent.",
    });
  }

  private stale(): HttpException {
    return new ConflictException({
      code: "withdrawal_stale",
      message: "The withdrawal changed: quote it again.",
    });
  }

  private hashKey(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }

  private toView(withdrawal: WithdrawalRecord): WithdrawalView {
    const dollarCents = Number(withdrawal.senderAmount);
    const receiveCents = Number(withdrawal.receiverAmount);
    const quotation = withdrawal.commercialRate.toNumber();
    return {
      id: withdrawal.id,
      status: withdrawal.status.toLowerCase() as WithdrawalStatusView,
      receiveCents,
      feeCents: Math.max(0, Math.round((dollarCents * quotation) / 100) - receiveCents),
      dollarCents,
      rate: quotation / 100,
      quoteExpiresAt: withdrawal.quoteExpiresAt.toISOString(),
      payoutCode: withdrawal.externalPayoutId,
      failureCode: withdrawal.failureCode,
      createdAt: withdrawal.createdAt.toISOString(),
      submittedAt: withdrawal.submittedAt?.toISOString() ?? null,
      settledAt: withdrawal.settledAt?.toISOString() ?? null,
    };
  }
}
