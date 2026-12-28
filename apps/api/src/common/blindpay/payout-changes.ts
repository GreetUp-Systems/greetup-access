import { type Prisma } from "@access/database";

import { type BlindPayPayout, type BlindPayPayoutStatus } from "./blindpay-payout.types";

export type WithdrawalStatus = Prisma.WithdrawalGetPayload<Record<string, never>>["status"];

const statuses: Record<BlindPayPayoutStatus, WithdrawalStatus> = {
  processing: "PROCESSING",
  on_hold: "ON_HOLD",
  completed: "COMPLETED",
  failed: "FAILED",
  refunded: "REFUNDED",
};

/** What a payout changes in its withdrawal, the same from an answer and from a webhook. */
export function payoutChanges(
  payout: BlindPayPayout,
): Pick<
  Prisma.WithdrawalUpdateManyMutationInput,
  "status" | "externalPayoutId" | "failureCode" | "settledAt" | "providerUpdatedAt"
> {
  const status = statuses[payout.status];
  const failed = payout.status === "failed" || payout.status === "refunded";
  return {
    status,
    externalPayoutId: payout.id,
    failureCode: failed ? (payout.failureReason ?? `payout_${payout.status}`) : null,
    settledAt: isSettled(payout) ? (payout.updatedAt ?? new Date()) : null,
    ...(payout.updatedAt === null ? {} : { providerUpdatedAt: payout.updatedAt }),
  };
}

/**
 * BlindPay does not deliver in order: only a newer version changes the withdrawal. The answer to the
 * creation has no version, so it never covers a versioned one, nor reopens what already settled.
 */
export function payoutIsNewer(payout: BlindPayPayout): Prisma.WithdrawalWhereInput {
  if (payout.updatedAt === null) {
    return { providerUpdatedAt: null, ...(isSettled(payout) ? {} : { settledAt: null }) };
  }
  return {
    OR: [
      { providerUpdatedAt: null },
      { providerUpdatedAt: { lt: payout.updatedAt } },
      // Two events of the same instant: the one that settles wins.
      { providerUpdatedAt: payout.updatedAt, settledAt: null },
    ],
  };
}

function isSettled(payout: BlindPayPayout): boolean {
  return payout.status !== "processing" && payout.status !== "on_hold";
}
