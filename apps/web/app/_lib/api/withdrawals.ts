import { apiRequest } from "./client";

// Mirrors of the producer's money (apps/api/src/withdrawals/withdrawals.types.ts, SPEC-011 §6).
// Amounts in cents: in dollars where the name says so, in reais everywhere else.

export interface Balance {
  dollarCents: number;
  /** At the current rate, before the fee; null while BlindPay does not answer. */
  estimatedCents: number | null;
  /** What would arrive by withdrawing everything; null as above, or below the minimum. */
  receivableCents: number | null;
  /** Reais for one dollar. */
  rate: number | null;
  minimumDollarCents: number;
  /** "•••.982.247-••", once the producer confirmed their CPF. */
  pixDocument: string | null;
  withdrawals: "available" | "paused";
}

export type WithdrawalStatus =
  | "quoted"
  | "signing"
  | "submitting"
  | "processing"
  | "on_hold"
  | "completed"
  | "failed"
  | "refunded"
  | "not_sent";

export interface Withdrawal {
  id: string;
  status: WithdrawalStatus;
  receiveCents: number;
  feeCents: number;
  dollarCents: number;
  rate: number;
  quoteExpiresAt: string;
  /** What to tell BlindPay about a withdrawal it did not finish. */
  payoutCode: string | null;
  failureCode: string | null;
  createdAt: string;
  submittedAt: string | null;
  settledAt: string | null;
}

const base = "/producers/me";

export function getBalance(token: string): Promise<Balance> {
  return apiRequest<Balance>(`${base}/balance`, { token });
}

/** The producer's own CPF as the Pix key, compared with the verified one (W1). */
export function savePixAccount(token: string, document: string): Promise<{ pixDocument: string }> {
  return apiRequest(`${base}/pix-account`, { method: "PUT", token, body: { document } });
}

export function listWithdrawals(token: string): Promise<Withdrawal[]> {
  return apiRequest<Withdrawal[]>(`${base}/withdrawals`, { token });
}

export function getWithdrawal(token: string, id: string): Promise<Withdrawal> {
  return apiRequest<Withdrawal>(`${base}/withdrawals/${id}`, { token });
}

/** Exact reais, or everything there is. Each quote takes the place of the one before. */
export type WithdrawalRequest = { receiveCents: number } | { all: true };

export function quoteWithdrawal(
  token: string,
  request: WithdrawalRequest,
  signal: AbortSignal,
): Promise<Withdrawal> {
  return apiRequest<Withdrawal>(`${base}/withdrawals`, {
    method: "POST",
    token,
    body: request,
    signal,
  });
}

export function authorizeWithdrawal(
  token: string,
  id: string,
): Promise<{ withdrawal: Withdrawal; hashToSign: string }> {
  return apiRequest(`${base}/withdrawals/${id}/authorize`, { method: "POST", token });
}

export function submitWithdrawalSignature(
  token: string,
  id: string,
  signed: { hash: string; signature: string },
): Promise<Withdrawal> {
  return apiRequest<Withdrawal>(`${base}/withdrawals/${id}/signature`, {
    method: "POST",
    token,
    body: signed,
  });
}
