import { type HolderView } from "../holders/holders.types";

export type PurchaseStatusView =
  | "initiated"
  | "awaiting_payment"
  | "payment_confirmed"
  | "ticket_issued"
  | "payment_failed"
  | "payment_refunded";

export interface PurchaseTicketView {
  id: string;
  status: "pending_mint" | "issued";
  tokenId: number | null;
}

/** Public event data the checkout screens show (SPEC-005 v1.8). */
export interface PurchaseEventView {
  slug: string;
  name: string;
  startsAt: string;
  endsAt: string | null;
  venueName: string | null;
  address: string | null;
}

/** The buyer sees a single service fee; its composition stays in the database (SPEC-005 §5). */
export interface PurchaseView {
  id: string;
  status: PurchaseStatusView;
  eventId: string;
  ticketTypeId: string;
  event: PurchaseEventView;
  ticketType: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  serviceFeeCents: number | null;
  totalCents: number | null;
  pixCode: string | null;
  /** BlindPay has the Pix; the tickets wait for the money to reach the producer (SPEC-014 9E). */
  paymentReceived: boolean;
  createdAt: string;
  /** The end of the reservation, while the order waits for the Pix (SPEC-019 T3). */
  reservedUntil: string | null;
  requiresHolderDocument: boolean;
  /** Who uses each ticket, in their order; empty until informed. */
  holders: HolderView[];
  tickets: PurchaseTicketView[];
}

export interface PurchaseCheckoutConfig {
  token: string;
  partnerFeeId: string | undefined;
  /** Ceiling of an order's subtotal in BRL cents, below the Pix maximum with a margin (D-26). */
  maxTotalCents: number;
}

export const PURCHASE_CHECKOUT_CONFIG = Symbol("PURCHASE_CHECKOUT_CONFIG");

/** What the waiting screen shows; the texts belong to the frontend (SPEC-008 §7). */
export type PurchaseStage =
  | "order_placed"
  | "awaiting_payment"
  | "payment_received"
  | "payment_confirmed"
  | "ticket_issued"
  | "not_completed";

export interface PurchaseStreamTiming {
  pollMs: number;
  heartbeatMs: number;
  timeoutMs: number;
}

export const PURCHASE_STREAM_TIMING = Symbol("PURCHASE_STREAM_TIMING");
