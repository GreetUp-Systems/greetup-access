import { publicEnv } from "../env";
import { ApiError, apiRequest } from "./client";

// Mirror of the purchase view (apps/api/src/purchases/purchases.types.ts, PurchaseView).
export type PurchaseStatus =
  | "initiated"
  | "awaiting_payment"
  | "payment_confirmed"
  | "ticket_issued"
  | "payment_failed"
  | "payment_refunded";

/** Mirror of apps/api/src/holders/holders.types.ts. */
export type HolderField = "firstName" | "lastName" | "email" | "document";

export interface Holder {
  firstName: string;
  lastName: string;
  email: string;
  /** 11 digits; null when the event does not ask for it. */
  document: string | null;
}

/** `GET /api/me/holder-suggestion`: the "Este é meu", without a name before the first one. */
export interface HolderSuggestion {
  firstName: string | null;
  lastName: string | null;
  email: string;
}

export interface PurchaseView {
  id: string;
  status: PurchaseStatus;
  eventId: string;
  ticketTypeId: string;
  event: {
    slug: string;
    name: string;
    startsAt: string;
    endsAt: string | null;
    venueName: string | null;
    address: string | null;
  };
  ticketType: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  serviceFeeCents: number | null;
  totalCents: number | null;
  pixCode: string | null;
  /** The Pix arrived; the tickets wait for its delivery to the producer (SPEC-014 9E). */
  paymentReceived: boolean;
  createdAt: string;
  /** The end of the reservation, while the order waits for the Pix (SPEC-019 T3). */
  reservedUntil: string | null;
  /** The event asks for the CPF of each holder. */
  requiresHolderDocument: boolean;
  /** Who uses each ticket, in their order; empty until informed. */
  holders: Holder[];
  tickets: Array<{ id: string; status: "pending_mint" | "issued"; tokenId: number | null }>;
}

/** Reserves and quotes (SPEC-005 §9): the service fee appears before any Pix. */
export function createPurchase(
  token: string,
  body: { ticketTypeId: string; quantity: number },
  idempotencyKey: string,
): Promise<PurchaseView> {
  return apiRequest<PurchaseView>("/purchases", { method: "POST", token, body, idempotencyKey });
}

export function getPurchase(token: string, purchaseId: string): Promise<PurchaseView> {
  return apiRequest<PurchaseView>(`/purchases/${encodeURIComponent(purchaseId)}`, { token });
}

/** Replaces the whole list, in the order of the tickets (SPEC-019 §6). */
export function saveHolders(
  token: string,
  purchaseId: string,
  holders: readonly Holder[],
): Promise<PurchaseView> {
  return apiRequest<PurchaseView>(`/purchases/${encodeURIComponent(purchaseId)}/holders`, {
    method: "PUT",
    token,
    body: {
      // The CPF only goes to an event that asks for it.
      holders: holders.map(({ document, ...holder }) =>
        document === null ? holder : { ...holder, document },
      ),
    },
  });
}

export function getHolderSuggestion(token: string): Promise<HolderSuggestion> {
  return apiRequest<HolderSuggestion>("/me/holder-suggestion", { token });
}

/** Creates the Pix for the total the buyer saw; a different total answers 409. */
export function createPix(
  token: string,
  purchaseId: string,
  expectedTotalCents: number,
): Promise<PurchaseView> {
  return apiRequest<PurchaseView>(`/purchases/${encodeURIComponent(purchaseId)}/pix`, {
    method: "POST",
    token,
    body: { expectedTotalCents },
  });
}

/** The order's stage for the buyer, from the stream (SPEC-008 §7). */
export type PurchaseStage =
  | "order_placed"
  | "awaiting_payment"
  | "payment_received"
  | "payment_confirmed"
  | "ticket_issued"
  | "not_completed";

export interface PurchaseStreamHandlers {
  onStage: (stage: PurchaseStage) => void;
  /** The stream ran its 15 minutes; the caller reads the order from then on. */
  onTimeout: () => void;
}

// The server closed the stream (final stage or timeout): not a drop to reconnect from.
class StreamClosed extends Error {}

/**
 * Follows the order by `GET /purchases/:id/stream` (SPEC-008 §7), with fetch streaming because
 * EventSource cannot send the bearer token. A dropped connection reconnects; the stream ending
 * after a final stage or the timeout, an aborted signal or a refused request settle the promise.
 */
export async function followPurchase(
  token: string,
  purchaseId: string,
  handlers: PurchaseStreamHandlers,
  signal: AbortSignal,
): Promise<void> {
  const { fetchEventSource } = await import("@microsoft/fetch-event-source");
  try {
    await fetchEventSource(
      `${publicEnv.apiUrl}/purchases/${encodeURIComponent(purchaseId)}/stream`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        signal,
        openWhenHidden: true,
        async onopen(response) {
          if (!response.ok) {
            throw new ApiError(response.status, `http_${response.status}`, "Stream refused.", null);
          }
        },
        onmessage(message) {
          if (message.event === "status") {
            const data = JSON.parse(message.data) as { stage: PurchaseStage };
            handlers.onStage(data.stage);
          } else if (message.event === "timeout") {
            handlers.onTimeout();
          }
        },
        onclose() {
          throw new StreamClosed();
        },
        onerror(error) {
          if (error instanceof StreamClosed || error instanceof ApiError) {
            throw error;
          }
          // A dropped connection: fetch-event-source tries again.
          return undefined;
        },
      },
    );
  } catch (error) {
    if (!(error instanceof StreamClosed)) {
      throw error;
    }
  }
}
