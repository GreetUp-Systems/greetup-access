import type {
  ProducerEvent,
  ProducerProfile,
  RecentSale,
  SalesPeriod,
  SalesSummary,
} from "../api/producer";
import { groupEvents, nextEvent } from "./events";

/**
 * The Painel's two shapes (SPEC-015 §6): before the producer can sell, the setup in steps; then the
 * numbers. A producer paused by a request for information keeps the numbers once it has published.
 */
export function dashboardView(
  producer: ProducerProfile,
  events: readonly ProducerEvent[],
): "setup" | "dashboard" {
  if (producer.onboardingStatus === "ready") {
    return "dashboard";
  }
  const paused = producer.compliance.status === "compliance_request";
  return paused && events.some((event) => event.status === "published") ? "dashboard" : "setup";
}

/**
 * The notice at the top (P7): sales paused by a request for information, when something is
 * published; or a request that lets the sales go on (approved_rfi). The first visit after the
 * approval is the screen's, since it is remembered in the browser.
 */
export function dashboardNotice(
  producer: ProducerProfile,
  events: readonly ProducerEvent[],
): "paused" | "rfi" | null {
  const { status, hasOpenRfi } = producer.compliance;
  if (status === "compliance_request" && events.some((event) => event.status === "published")) {
    return "paused";
  }
  return status === "approved_rfi" && hasOpenRfi ? "rfi" : null;
}

export interface Trend {
  direction: "positive" | "negative" | "neutral";
  /** Whole percent, without the sign. */
  percent: number;
}

/** Against the previous period of the same length; none when nothing sold in it. */
export function salesTrend(current: number, previous: number): Trend | null {
  if (previous === 0) {
    return null;
  }
  const change = Math.round(((current - previous) / previous) * 100);
  return {
    direction: change > 0 ? "positive" : change < 0 ? "negative" : "neutral",
    percent: Math.abs(change),
  };
}

export const salesPeriods: readonly SalesPeriod[] = ["7d", "30d", "90d"];
export const periodDays: Record<SalesPeriod, number> = { "7d": 7, "30d": 30, "90d": 90 };

/**
 * What stands in the chart's place until the producer's first sale ever (SPEC-015 L7): the next thing
 * to do. `next_event` is who only has events that are over. Null once something was sold.
 */
export type FirstSale = "first_event" | "next_event" | "publish" | "share";

export function firstSale(
  events: readonly ProducerEvent[],
  recent: readonly RecentSale[],
  now: Date,
): FirstSale | null {
  if (recent.length > 0) {
    return null;
  }
  // An event that has started no longer sells (SPEC-005): only the next one can bring the first sale.
  if (nextEvent(events, now) !== null) {
    return "share";
  }
  if (events.some((event) => event.status === "draft")) {
    return "publish";
  }
  return events.length === 0 ? "first_event" : "next_event";
}

const otherEventsLimit = 3;

/**
 * "Outros eventos" (L6): what is on sale and the drafts, each from the soonest, without the event
 * already shown beside the chart. Only drafts take the name "Rascunhos".
 */
export function otherEvents(
  events: readonly ProducerEvent[],
  shown: ProducerEvent | null,
  now: Date,
): { title: "Outros eventos" | "Rascunhos"; events: ProducerEvent[] } {
  const groups = groupEvents(events, now);
  const others = [...groups.on_sale, ...groups.drafts].filter((event) => event.id !== shown?.id);
  const visible = others.slice(0, otherEventsLimit);
  return {
    title: visible.every((event) => event.status === "draft") ? "Rascunhos" : "Outros eventos",
    events: visible,
  };
}

/** How many tickets were sold today, the last day of any period. */
export function soldToday(summary: SalesSummary | null): number {
  return summary?.daily.at(-1)?.tickets ?? 0;
}

/**
 * A name for each of the last sales, which the API lists without one: when, what and how many. Equal
 * ones are counted from the oldest, so that a name never changes as others arrive above it.
 */
export function saleKeys(sales: readonly RecentSale[]): string[] {
  const seen = new Map<string, number>();
  return sales
    .map((sale) => [sale.confirmedAt, sale.eventName, sale.ticketTypeName, sale.quantity].join("|"))
    .reverse()
    .map((name) => {
      const count = (seen.get(name) ?? 0) + 1;
      seen.set(name, count);
      return `${name}|${count}`;
    })
    .reverse();
}

export interface SaleArrival {
  tickets: number;
  salesCents: number;
  /** The new lines of the last sales, by `saleKeys`. */
  keys: ReadonlySet<string>;
}

export interface SalesReading {
  summary: SalesSummary;
  recent: RecentSale[];
}

/**
 * What was sold between two readings of the same days (L4); null when nothing was, or when they
 * cannot be compared: another period, or a new day, which takes the oldest one out of the total.
 */
export function saleArrival(before: SalesReading, after: SalesReading): SaleArrival | null {
  const sameDays =
    before.summary.period === after.summary.period &&
    before.summary.daily.at(-1)?.date === after.summary.daily.at(-1)?.date;
  const tickets = after.summary.tickets - before.summary.tickets;
  if (!sameDays || tickets <= 0) {
    return null;
  }
  const known = new Set(saleKeys(before.recent));
  return {
    tickets,
    salesCents: Math.max(0, after.summary.salesCents - before.summary.salesCents),
    keys: new Set(saleKeys(after.recent).filter((key) => !known.has(key))),
  };
}

export type SetupStepState = "done" | "current" | "in_progress" | "pending" | "attention" | "error";

export interface SetupStep {
  key: "account" | "terms" | "data" | "documents" | "verification";
  title: string;
  state: SetupStepState;
  detail: string;
}

/**
 * The receiving account's step: ready, being prepared, or not prepared, when it failed or its
 * resume in the background gave up (`stopped`, SPEC-015 R3 and R6), as the notice above says.
 */
export function accountStep(producer: ProducerProfile, stopped = false): SetupStep {
  const stellar = producer.stellar.status;
  const step = (state: SetupStepState, detail: string): SetupStep => ({
    key: "account",
    title: "Conta de recebimento",
    state,
    detail,
  });
  if (stellar === "active") {
    return step("done", "Pronta");
  }
  return stellar === "failed" || stopped
    ? step("error", "Não deu para preparar")
    : step("in_progress", "Preparando…");
}

/**
 * The setup of the Painel (Configuração pendente, 298:3589 and 298:4040), the Recebimento steps
 * as the API knows them: the terms count as accepted once the BlindPay customer exists, or when
 * the flow kept the acceptance; data and documents only exist once sent. `rfiDeadline` is "3 nov";
 * `accountStopped`, the resume of the receiving account that gave up (R6).
 */
export function setupSteps(
  producer: ProducerProfile,
  {
    termsAccepted,
    rfiDeadline,
    accountStopped = false,
  }: { termsAccepted: boolean; rfiDeadline: string | null; accountStopped?: boolean },
): SetupStep[] {
  const kyc = producer.compliance.status;
  const sent = kyc !== null;
  const account = accountStep(producer, accountStopped);
  const termsDone = sent || termsAccepted;
  const terms: SetupStep = termsDone
    ? { key: "terms", title: "Termos da BlindPay", state: "done", detail: "Aceitos" }
    : { key: "terms", title: "Termos da BlindPay", state: "current", detail: "Agora" };
  const data: SetupStep = sent
    ? { key: "data", title: "Seus dados", state: "done", detail: "Preenchidos" }
    : {
        key: "data",
        title: "Seus dados",
        state: termsDone ? "current" : "pending",
        detail: "Nome, CPF e endereço",
      };
  const documents: SetupStep = sent
    ? { key: "documents", title: "Documentos", state: "done", detail: "Enviados" }
    : {
        key: "documents",
        title: "Documentos",
        state: "pending",
        detail: "Documento, selfie e comprovante",
      };
  return [account, terms, data, documents, verificationStep(producer, rfiDeadline)];
}

/** The step the setup stops at: the one to take now, or the one that failed or is on its way. */
export function currentSetupStep(steps: readonly SetupStep[]): SetupStep | null {
  for (const state of ["current", "error", "in_progress"] as const) {
    const step = steps.find((candidate) => candidate.state === state);
    if (step !== undefined) {
      return step;
    }
  }
  return null;
}

/** The Verificação step, as the Recebimento's Etapas show it (§5.2). */
export function verificationStep(producer: ProducerProfile, rfiDeadline: string | null): SetupStep {
  const step = (state: SetupStepState, detail: string): SetupStep => ({
    key: "verification",
    title: "Verificação",
    state,
    detail,
  });
  const { status, hasOpenRfi } = producer.compliance;
  if (status === "compliance_request" || (status === "approved_rfi" && hasOpenRfi)) {
    return step(
      "current",
      rfiDeadline === null ? "A BlindPay pediu informações" : `Responder até ${rfiDeadline}`,
    );
  }
  if (producer.onboardingStatus === "ready") {
    return step("done", "Aprovada");
  }
  switch (status) {
    case null:
      return step("pending", "Depois do envio");
    case "verifying":
      return step("in_progress", "Em análise");
    case "rejected":
      return step("error", "Recusada");
    default:
      // Approved: BlindPay's wallet is being registered, or the account is still on its way.
      return producer.onboardingStatus === "wallet_registration_pending"
        ? step("in_progress", "Liberando o recebimento…")
        : step("done", "Aprovada");
  }
}
