export type WithdrawalStatusView =
  | "quoted"
  | "signing"
  | "submitting"
  | "processing"
  | "on_hold"
  | "completed"
  | "failed"
  | "refunded"
  | "not_sent";

/** Amounts in cents, in dollars where the name says so and in reais everywhere else. */
export interface WithdrawalView {
  id: string;
  status: WithdrawalStatusView;
  receiveCents: number;
  feeCents: number;
  dollarCents: number;
  /** Reais for one dollar. */
  rate: number;
  quoteExpiresAt: string;
  /** What the producer quotes when asking about a withdrawal BlindPay did not finish. */
  payoutCode: string | null;
  failureCode: string | null;
  createdAt: string;
  submittedAt: string | null;
  settledAt: string | null;
}

export interface BalanceView {
  dollarCents: number;
  /** In reais at the current rate, before the fee; null while BlindPay does not answer. */
  estimatedCents: number | null;
  /** What would arrive by withdrawing everything; null as above, or below the minimum. */
  receivableCents: number | null;
  rate: number | null;
  minimumDollarCents: number;
  /** `•••.456.789-••`, once the producer confirmed their CPF. */
  pixDocument: string | null;
  withdrawals: "available" | "paused";
}

export type AuthorizationView = { withdrawal: WithdrawalView; hashToSign: string };
