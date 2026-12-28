import type { StepState } from "@access/ui/components/step";
import type { WithdrawalState } from "@access/ui/components/withdrawal";

import type { Balance, Withdrawal, WithdrawalStatus } from "../api/withdrawals";
import { ApiError } from "../api/client";
import {
  formatAmount,
  formatHour,
  formatNearDay,
  formatPrice,
  formatShortDayMonth,
} from "../format";

// The balance and the withdrawal by Pix (SPEC-011 §7): what each state of the money says.

export const withdrawHref = "/producer/receiving/withdraw";

/** The way out of one withdrawal, so that a reload keeps following it. */
export function trackingHref(id: string): string {
  return `${withdrawHref}?saque=${id}`;
}

/** The largest amount the field takes: nine digits of cents, far above BlindPay's maximum. */
const maxDigits = 9;

/** Typed as in a bank's app, from the cents: "5" is 0,05, "50000" is 500,00. */
export function typedCents(value: string): number {
  return Number(value.replace(/\D/g, "").slice(0, maxDigits));
}

/** What the field shows: nothing for zero, so that the placeholder does. */
export function typedAmount(cents: number): string {
  return cents === 0 ? "" : formatAmount(cents);
}

export function dollars(cents: number): string {
  return `${formatAmount(cents)} em dólar digital`;
}

const activeStatuses: ReadonlySet<WithdrawalStatus> = new Set([
  "submitting",
  "processing",
  "on_hold",
]);

/** Still on its way: worth reading again. */
export function isMoving(withdrawal: Withdrawal): boolean {
  return activeStatuses.has(withdrawal.status);
}

export function rowState(status: WithdrawalStatus): WithdrawalState {
  switch (status) {
    case "completed":
      return "paid";
    case "on_hold":
      return "in_review";
    case "refunded":
      return "returned";
    case "failed":
      return "unfinished";
    default:
      return "sending";
  }
}

/** "Hoje, 16h20", "Ontem, 9h", "18 dez, 14h02": when it was asked for. */
export function withdrawalMoment(withdrawal: Withdrawal, now: Date): string {
  const at = withdrawal.submittedAt ?? withdrawal.createdAt;
  const near = formatNearDay(at, now);
  const day = near === "Hoje" || near === "Ontem" ? near : formatShortDayMonth(at);
  return `${day}, ${formatHour(at)}`;
}

/** Why the producer cannot withdraw right now; null when they can. */
export type BalanceBlock = "empty" | "below_minimum" | "paused" | null;

export function balanceBlock(balance: Balance): BalanceBlock {
  if (balance.withdrawals === "paused") {
    return "paused";
  }
  if (balance.dollarCents === 0) {
    return "empty";
  }
  return balance.dollarCents < balance.minimumDollarCents ? "below_minimum" : null;
}

/** "US$ 10, hoje R$ 56,78"; without a rate, only the dollars. */
export function minimumText({ minimumDollarCents, rate }: Balance): string {
  const minimum = `US$ ${minimumDollarCents / 100}`;
  return rate === null
    ? minimum
    : `${minimum}, hoje ${formatPrice(Math.ceil(minimumDollarCents * rate))}`;
}

const noticeDays = 7;

/**
 * What asks for the producer's attention above the balance: money that stayed with BlindPay, for as
 * long as it does; and the last withdrawal, when the bank refused it in the last days.
 */
export function withdrawalNotice(withdrawals: readonly Withdrawal[], now: Date): Withdrawal | null {
  const unfinished = withdrawals.find((withdrawal) => withdrawal.status === "failed");
  if (unfinished !== undefined) {
    return unfinished;
  }
  const last = withdrawals[0];
  if (last?.status !== "refunded" || last.settledAt === null) {
    return null;
  }
  const age = now.getTime() - new Date(last.settledAt).getTime();
  return age < noticeDays * 86_400_000 ? last : null;
}

/** The withdrawal on its way: the scene of the arch in three pieces (736:240). */
export interface WithdrawalScene {
  title: string;
  description: string;
  steps: readonly StepState[];
  /** The producer may leave: BlindPay has it. */
  canLeave: boolean;
}

export const sceneSteps = ["Você autorizou", "A BlindPay recebeu", "Pix na sua conta"] as const;

export function withdrawalScene(withdrawal: Withdrawal, document: string | null): WithdrawalScene {
  const amount = formatPrice(withdrawal.receiveCents);
  switch (withdrawal.status) {
    case "processing":
      return {
        title: "Seu Pix está a caminho",
        // The hyphen that does not break: the CPF stays in one line.
        description: `${amount} para o seu CPF${document === null ? "" : ` ${document.replace("-", "\u2011")}`}. Costuma cair em minutos. Você pode sair desta tela.`,
        steps: ["done", "in_progress", "pending"],
        canLeave: true,
      };
    case "on_hold":
      return {
        title: "Seu saque está em análise",
        description: `A BlindPay está conferindo o saque de ${amount}. Você pode sair desta tela: o resultado aparece no Recebimento.`,
        steps: ["done", "attention", "pending"],
        canLeave: true,
      };
    case "completed":
      return {
        title: "Pix enviado",
        description: `${amount} já ${withdrawal.receiveCents === 100 ? "está" : "estão"} na sua conta.`,
        steps: ["done", "done", "done"],
        canLeave: true,
      };
    default:
      return {
        title: "Enviando seu saque",
        description: "Leva alguns segundos. Não feche esta tela.",
        steps: ["in_progress", "pending", "pending"],
        canLeave: false,
      };
  }
}

/** Why the amount on the screen has no quote. */
export type QuoteProblem =
  "below_minimum" | "above_maximum" | "insufficient_balance" | "in_progress" | "paused" | "failed";

export function quoteProblem(error: unknown): QuoteProblem {
  switch (error instanceof ApiError ? error.code : null) {
    case "below_minimum":
      return "below_minimum";
    case "above_maximum":
      return "above_maximum";
    case "insufficient_balance":
      return "insufficient_balance";
    case "withdrawal_in_progress":
      return "in_progress";
    case "withdrawals_paused":
      return "paused";
    default:
      return "failed";
  }
}

/** Under the amount: how much can be received, or why this amount cannot. */
export function amountHint(balance: Balance, problem: QuoteProblem | null): string {
  const limit = balance.receivableCents === null ? null : formatPrice(balance.receivableCents);
  switch (problem) {
    case "below_minimum":
      return `O mínimo é ${minimumText(balance)}`;
    case "insufficient_balance":
      return limit === null ? "Passa do seu saldo" : `Você pode receber até ${limit}`;
    case "above_maximum":
      return "Passa do limite da BlindPay para agora";
    default:
      return limit === null ? "Digite o valor" : `Até ${limit}`;
  }
}

/** The problems the amount itself has; the others are a notice over it. */
export function isAmountProblem(problem: QuoteProblem | null): boolean {
  return (
    problem === "below_minimum" || problem === "above_maximum" || problem === "insufficient_balance"
  );
}

/** What stopped the withdrawal before BlindPay had it: nothing left the balance. */
export type SendProblem = "changed" | "not_signed" | "not_sent";

export function sendProblem(error: unknown): SendProblem {
  const code = error instanceof ApiError ? error.code : null;
  if (code === "quote_expired" || code === "withdrawal_stale" || code === "withdrawal_not_found") {
    return "changed";
  }
  return error instanceof ApiError ? "not_sent" : "not_signed";
}

export const sendProblems: Record<SendProblem, { title: string; text: string }> = {
  changed: {
    title: "A cotação mudou",
    text: "Confira o novo valor e confirme de novo. Nada saiu do seu saldo.",
  },
  not_signed: {
    title: "Não deu para autorizar o saque",
    text: "Nada saiu do seu saldo. Tente de novo.",
  },
  not_sent: {
    title: "O saque não foi enviado",
    text: "Nada saiu do seu saldo. Tente de novo em instantes.",
  },
};

// The API stops taking the signature 30 seconds before the quote ends (SPEC-011 §6).
const quoteMarginMs = 30_000;

/** For how many seconds more this quote can be confirmed. */
export function quoteSeconds(withdrawal: Withdrawal, now: number): number {
  const end = new Date(withdrawal.quoteExpiresAt).getTime() - quoteMarginMs;
  return Math.max(0, Math.ceil((end - now) / 1_000));
}

/** 292 → "4:52". */
export function formatSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
