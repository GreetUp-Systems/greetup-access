/** What a payout is worth now, without creating anything: rates as BlindPay sends them, 568 = R$ 5.68. */
export interface BlindPayPayoutRate {
  commercialQuotation: number;
  /** What the amount asked about becomes in reais, with the fees already out. */
  resultAmount: number;
}

export interface BlindPayPayoutQuoteInput {
  bankAccountId: string;
  /** `receiver`: exact reais on arrival, fees on top. `sender`: exact dollars out, fees taken from them. */
  side: "receiver" | "sender";
  requestAmountCents: number;
  token: string;
}

/** Amounts in cents: dollars out of the wallet, reais into the bank account. */
export interface BlindPayPayoutQuote {
  id: string;
  expiresAt: Date;
  senderAmount: number;
  receiverAmount: number;
  commercialQuotation: number;
  blindpayQuotation: number;
}

export const blindPayPayoutStatuses = [
  "processing",
  "on_hold",
  "completed",
  "failed",
  "refunded",
] as const;

export type BlindPayPayoutStatus = (typeof blindPayPayoutStatuses)[number];

export interface BlindPayPayout {
  id: string;
  status: BlindPayPayoutStatus;
  /** The version of the payout; the answer to its creation does not bring one. */
  updatedAt: Date | null;
  /** Why the bank refused the Pix, such as `invalid_key`. */
  failureReason: string | null;
}

/** The withdrawal by Pix from the producer's own wallet (SPEC-011). */
export interface BlindPayPayoutGateway {
  getPayoutRate(input: { token: string; amountCents: number }): Promise<BlindPayPayoutRate>;
  /** The customer's document as BlindPay shows it: `***.456.789-**`, or null without one. */
  getCustomerDocument(customerId: string): Promise<string | null>;
  createPixAccount(
    input: { customerId: string; pixKey: string },
    idempotencyKey: string,
  ): Promise<{ id: string }>;
  createPayoutQuote(
    input: BlindPayPayoutQuoteInput,
    idempotencyKey: string,
  ): Promise<BlindPayPayoutQuote>;
  /** The payment out of the wallet, for its owner to sign: an XDR without signatures. */
  prepareStellarPayout(input: { quoteId: string; address: string }): Promise<string>;
  /** Creates the payout; BlindPay itself sends the signed transaction to the network. */
  createStellarPayout(
    input: { quoteId: string; address: string; signedTransaction: string },
    idempotencyKey: string,
  ): Promise<BlindPayPayout>;
  getPayout(payoutId: string): Promise<BlindPayPayout>;
  /** The payout a quote became, among the customer's latest ones. */
  findPayoutByQuote(customerId: string, quoteId: string): Promise<BlindPayPayout | null>;
}

export const BLINDPAY_PAYOUT_GATEWAY = Symbol("BLINDPAY_PAYOUT_GATEWAY");

export function isBlindPayPayoutStatus(value: unknown): value is BlindPayPayoutStatus {
  return blindPayPayoutStatuses.some((status) => status === value);
}

/** The bank's reason inside a payout, as it comes in an answer or in a webhook. */
export function payoutFailureReason(payout: Record<string, unknown>): string | null {
  const payment = payout.tracking_payment;
  if (typeof payment !== "object" || payment === null) {
    return null;
  }
  const reason = (payment as Record<string, unknown>).provider_error_reason;
  return typeof reason === "string" && /^[a-z0-9_]{1,80}$/i.test(reason) ? reason : null;
}
