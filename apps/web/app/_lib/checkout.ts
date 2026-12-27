import { ApiError } from "./api/client";
import { type PurchaseView } from "./api/purchases";

/**
 * Why the order could not be created, as the chooser shows it (SPEC-014 §6 and §7): Valor mínimo,
 * Valor máximo, Esgotou na escolha, the event page's closed sales, or Falha ao continuar.
 */
export type CreationNotice =
  "below_minimum" | "above_maximum" | "sold_out" | "event_closed" | "failed";

export function creationNotice(error: unknown): CreationNotice {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "purchase_below_minimum":
        return "below_minimum";
      case "purchase_above_maximum":
        return "above_maximum";
      case "ticket_type_sold_out":
        return "sold_out";
      case "event_not_on_sale":
        return "event_closed";
    }
  }
  return "failed";
}

/**
 * What "Gerar Pix" leads to when the API refuses it (SPEC-014 §7): Total mudou, Erro de conexão,
 * an expired reservation (recreated by the app), Pagamento não concluído, or back to the chooser
 * with its Pix range notice.
 */
export type PixNotice =
  | "total_changed"
  | "connection"
  | "expired"
  | "holders_missing"
  | "not_completed"
  | "below_minimum"
  | "above_maximum";

export function pixNotice(error: unknown): PixNotice {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "purchase_total_changed":
        return "total_changed";
      case "purchase_expired":
        return "expired";
      case "purchase_holders_missing":
        return "holders_missing";
      case "payment_rejected":
      case "purchase_not_payable":
        return "not_completed";
      case "purchase_below_minimum":
        return "below_minimum";
      case "purchase_above_maximum":
        return "above_maximum";
    }
  }
  // No answer, the provider unavailable or an unexpected refusal: trying again is safe, since
  // the API answers the same purchase and never creates a second Pix.
  return "connection";
}

/** The purchase with the new total that comes with `purchase_total_changed`. */
export function changedPurchase(error: unknown): PurchaseView | null {
  if (!(error instanceof ApiError) || error.code !== "purchase_total_changed") {
    return null;
  }
  const body = error.body;
  if (typeof body !== "object" || body === null || !("purchase" in body)) {
    return null;
  }
  return (body as { purchase: PurchaseView }).purchase;
}

/** "Festival de Inverno · 2 × Pista", the order in one line. */
export function orderDescription(purchase: PurchaseView): string {
  return `${purchase.event.name} · ${purchase.quantity} × ${purchase.ticketType.name}`;
}

/**
 * Whether the checkout asks for the buyer's account activation (D-23): once the tickets are issued.
 * The activation and the issue leave from the same Access account, and the network takes one
 * transaction of it at a time: asked at the payment, the activation lost its turn (SPEC-005 §12).
 */
export function activationDue(status: PurchaseView["status"] | undefined): boolean {
  return status === "ticket_issued";
}

/**
 * What the checkout shows (SPEC-014 9E, SPEC-019 §7): who uses each ticket, the review, and then one
 * card from the Pix to the ticket.
 */
export type PurchaseScene =
  "holders" | "review" | "generating" | "waiting" | "received" | "issuing" | "ready" | "failed";

/**
 * The scene of an order. `holdersReady` is every ticket with its name and none being edited,
 * `generating` is the Pix being created, and `ticket` the first ticket:
 * undefined while it is read, null when it could not be. Null keeps what is on the screen, so an
 * order opened already issued does not pass through the issue again.
 */
export function purchaseScene(
  purchase: Pick<PurchaseView, "status" | "paymentReceived">,
  generating: boolean,
  ticket: { status: string } | null | undefined,
  holdersReady = true,
): PurchaseScene | null {
  if (generating) {
    return "generating";
  }
  switch (purchase.status) {
    case "initiated":
      return holdersReady ? "review" : "holders";
    case "awaiting_payment":
      return purchase.paymentReceived ? "received" : "waiting";
    case "payment_confirmed":
      return "issuing";
    case "ticket_issued":
      return ticket === undefined ? null : ticket?.status === "issued" ? "ready" : "issuing";
    case "payment_failed":
    case "payment_refunded":
      return "failed";
  }
}

const paidPath: readonly PurchaseScene[] = ["waiting", "received", "issuing", "ready"];

/**
 * The scene after `shown` on the way to `target`: once the Pix is on the screen, the payment, the
 * issue and the ticket are each seen, even when the news of all of them arrive together.
 */
export function nextScene(shown: PurchaseScene, target: PurchaseScene): PurchaseScene {
  const from = paidPath.indexOf(shown);
  return from >= 0 && paidPath.indexOf(target) > from ? (paidPath[from + 1] ?? target) : target;
}

/** How long a scene stays at least, to be read ("Pagamento recebido") or to finish opening. */
export const sceneMinimumMs: Partial<Record<PurchaseScene, number>> = {
  received: 1200,
  issuing: 760,
};

/** What a screen reader hears, once, when a scene comes in. */
export function sceneAnnouncement(scene: PurchaseScene, quantity: number): string {
  switch (scene) {
    case "holders":
    case "review":
      return "";
    case "generating":
      return "Gerando seu código Pix.";
    case "waiting":
      return "Código Pix pronto. Abra o app do seu banco e escolha Pix.";
    case "received":
      return "Pagamento recebido. Não precisa pagar de novo.";
    case "issuing":
      return issuingLead(quantity);
    case "ready":
      return `Ingresso pronto. ${readyLead(quantity)}`;
    case "failed":
      return "Pagamento não concluído.";
  }
}

// The follow-up's texts in singular or plural (Figma: Pagamento confirmado 146:2411 / 150:2645,
// Ingresso pronto 146:2500 / 150:2755).

/** "Estamos emitindo seus 2 ingressos." */
export function issuingLead(quantity: number): string {
  return quantity === 1
    ? "Estamos emitindo seu ingresso."
    : `Estamos emitindo seus ${quantity} ingressos.`;
}

/** "Emitindo seus 2 ingressos", the desktop's second step. */
export function issuingStep(quantity: number): string {
  return quantity === 1 ? "Emitindo seu ingresso" : `Emitindo seus ${quantity} ingressos`;
}

/** "Os 2 ingressos estão na sua conta." */
export function readyLead(quantity: number): string {
  return quantity === 1
    ? "O ingresso está na sua conta."
    : `Os ${quantity} ingressos estão na sua conta.`;
}
