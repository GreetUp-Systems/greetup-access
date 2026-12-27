import { ApiError } from "./api/client";
import { type PurchaseView } from "./api/purchases";
import {
  activationDue,
  changedPurchase,
  creationNotice,
  issuingLead,
  issuingStep,
  nextScene,
  orderDescription,
  pixNotice,
  type PurchaseScene,
  purchaseScene,
  readyLead,
  sceneAnnouncement,
} from "./checkout";

const apiError = (status: number, code: string, body: unknown = null) =>
  new ApiError(status, code, code, body);

const purchase: PurchaseView = {
  id: "p1",
  status: "initiated",
  eventId: "e1",
  ticketTypeId: "t1",
  event: {
    slug: "festival-de-inverno",
    name: "Festival de Inverno",
    startsAt: "2026-11-07T00:00:00.000Z",
    endsAt: null,
    venueName: "Casa Fluida",
    address: null,
  },
  ticketType: { id: "t1", name: "Pista" },
  quantity: 2,
  unitPriceCents: 12_000,
  subtotalCents: 24_000,
  serviceFeeCents: 2_520,
  totalCents: 26_520,
  pixCode: null,
  paymentReceived: false,
  createdAt: "2026-10-05T12:00:00.000Z",
  reservedUntil: "2026-10-05T12:10:00.000Z",
  requiresHolderDocument: false,
  holders: [],
  tickets: [],
};

describe("creationNotice", () => {
  it.each([
    ["purchase_below_minimum", "below_minimum"],
    ["purchase_above_maximum", "above_maximum"],
    ["ticket_type_sold_out", "sold_out"],
    ["event_not_on_sale", "event_closed"],
    ["producer_not_ready_for_sales", "failed"],
    ["ticket_type_not_available", "failed"],
  ])("maps %s to %s", (code, notice) => {
    expect(creationNotice(apiError(409, code))).toBe(notice);
  });

  it("treats a network failure or anything else as a failure to continue", () => {
    expect(creationNotice(apiError(0, "network_error"))).toBe("failed");
    expect(creationNotice(new Error("boom"))).toBe("failed");
  });
});

describe("pixNotice", () => {
  it.each([
    ["purchase_total_changed", "total_changed"],
    ["purchase_expired", "expired"],
    ["payment_rejected", "not_completed"],
    ["purchase_not_payable", "not_completed"],
    ["purchase_below_minimum", "below_minimum"],
    ["purchase_above_maximum", "above_maximum"],
    ["payment_provider_unavailable", "connection"],
    ["network_error", "connection"],
  ])("maps %s to %s", (code, notice) => {
    expect(pixNotice(apiError(409, code))).toBe(notice);
  });
});

describe("changedPurchase", () => {
  it("reads the new total that comes with purchase_total_changed", () => {
    const updated = { ...purchase, totalCents: 26_700 };
    expect(changedPurchase(apiError(409, "purchase_total_changed", { purchase: updated }))).toBe(
      updated,
    );
    expect(changedPurchase(apiError(409, "purchase_expired", { purchase: updated }))).toBeNull();
    expect(changedPurchase(apiError(409, "purchase_total_changed", null))).toBeNull();
  });
});

describe("activationDue", () => {
  it("waits for the tickets, so the activation never competes with their issue", () => {
    expect(activationDue("ticket_issued")).toBe(true);
    for (const status of [
      undefined,
      "initiated",
      "awaiting_payment",
      "payment_confirmed",
      "payment_failed",
      "payment_refunded",
    ] as const) {
      expect(activationDue(status)).toBe(false);
    }
  });
});

describe("purchaseScene", () => {
  const scene = (
    status: PurchaseView["status"],
    {
      paymentReceived = false,
      generating = false,
      ticket = undefined as unknown,
      holdersReady = true,
    } = {},
  ) =>
    purchaseScene(
      { status, paymentReceived },
      generating,
      ticket as { status: string } | null | undefined,
      holdersReady,
    );

  it("asks who uses each ticket before the review, and never after the Pix", () => {
    expect(scene("initiated", { holdersReady: false })).toBe("holders");
    expect(scene("awaiting_payment", { holdersReady: false })).toBe("waiting");
    expect(scene("payment_failed", { holdersReady: false })).toBe("failed");
  });

  it("follows the order from the review to the issue", () => {
    expect(scene("initiated")).toBe("review");
    expect(scene("initiated", { generating: true })).toBe("generating");
    expect(scene("awaiting_payment")).toBe("waiting");
    expect(scene("awaiting_payment", { paymentReceived: true })).toBe("received");
    expect(scene("payment_confirmed", { paymentReceived: true })).toBe("issuing");
  });

  it("is ready only with the first ticket, and waits while it is read", () => {
    expect(scene("ticket_issued")).toBeNull();
    expect(scene("ticket_issued", { ticket: null })).toBe("issuing");
    expect(scene("ticket_issued", { ticket: { status: "pending_mint" } })).toBe("issuing");
    expect(scene("ticket_issued", { ticket: { status: "issued" } })).toBe("ready");
  });

  it("fails with a payment that failed or went back", () => {
    expect(scene("payment_failed")).toBe("failed");
    expect(scene("payment_refunded", { paymentReceived: true })).toBe("failed");
  });
});

describe("nextScene", () => {
  it("shows every scene from the Pix to the ticket, even when the news arrive together", () => {
    const seen: PurchaseScene[] = ["waiting"];
    while (seen.at(-1) !== "ready") {
      seen.push(nextScene(seen.at(-1) ?? "ready", "ready"));
    }
    expect(seen).toEqual(["waiting", "received", "issuing", "ready"]);
  });

  it("goes straight to anything else", () => {
    expect(nextScene("review", "generating")).toBe("generating");
    expect(nextScene("review", "waiting")).toBe("waiting");
    expect(nextScene("generating", "review")).toBe("review");
    // An order already paid, found when the Pix was asked again.
    expect(nextScene("generating", "issuing")).toBe("issuing");
    expect(nextScene("waiting", "failed")).toBe("failed");
    expect(nextScene("received", "failed")).toBe("failed");
  });
});

describe("sceneAnnouncement", () => {
  it("says each scene of the purchase to a screen reader", () => {
    expect(sceneAnnouncement("review", 1)).toBe("");
    expect(sceneAnnouncement("received", 1)).toBe("Pagamento recebido. Não precisa pagar de novo.");
    expect(sceneAnnouncement("issuing", 2)).toBe("Estamos emitindo seus 2 ingressos.");
    expect(sceneAnnouncement("ready", 1)).toBe("Ingresso pronto. O ingresso está na sua conta.");
  });
});

describe("orderDescription", () => {
  it("says the event, the quantity and the ticket type", () => {
    expect(orderDescription(purchase)).toBe("Festival de Inverno · 2 × Pista");
  });
});

describe("follow-up texts", () => {
  it("speak of one ticket or of several", () => {
    expect(issuingLead(1)).toBe("Estamos emitindo seu ingresso.");
    expect(issuingLead(2)).toBe("Estamos emitindo seus 2 ingressos.");
    expect(issuingStep(1)).toBe("Emitindo seu ingresso");
    expect(issuingStep(3)).toBe("Emitindo seus 3 ingressos");
    expect(readyLead(1)).toBe("O ingresso está na sua conta.");
    expect(readyLead(2)).toBe("Os 2 ingressos estão na sua conta.");
  });
});
