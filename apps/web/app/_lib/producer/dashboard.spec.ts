import type { ProducerEvent, ProducerProfile, RecentSale, SalesSummary } from "../api/producer";
import {
  currentSetupStep,
  dashboardNotice,
  dashboardView,
  firstSale,
  otherEvents,
  saleArrival,
  saleKeys,
  salesTrend,
  setupSteps,
  soldToday,
} from "./dashboard";

const producer = (overrides: Partial<ProducerProfile> = {}): ProducerProfile => ({
  id: "p1",
  displayName: "Casa Fluida",
  onboardingStatus: "compliance_pending",
  compliance: { status: null, hasOpenRfi: false },
  stellar: { status: "active" },
  ...overrides,
});
const ready = producer({
  onboardingStatus: "ready",
  compliance: { status: "approved", hasOpenRfi: false },
});
const event = (status: ProducerEvent["status"]) => ({ status }) as ProducerEvent;

describe("dashboardView and dashboardNotice", () => {
  it("shows the setup until the producer can sell", () => {
    expect(dashboardView(producer(), [])).toBe("setup");
    expect(dashboardView(producer(), [event("draft")])).toBe("setup");
    expect(dashboardView(ready, [])).toBe("dashboard");
    expect(dashboardNotice(ready, [event("published")])).toBeNull();
  });

  it("keeps the numbers of a producer paused by a request, with its sales paused notice", () => {
    const paused = producer({ compliance: { status: "compliance_request", hasOpenRfi: true } });
    expect(dashboardView(paused, [event("published")])).toBe("dashboard");
    expect(dashboardNotice(paused, [event("published")])).toBe("paused");
    // Nothing published yet: still the setup, without the notice.
    expect(dashboardView(paused, [event("draft")])).toBe("setup");
    expect(dashboardNotice(paused, [event("draft")])).toBeNull();
  });

  it("warns about a request that lets the sales go on", () => {
    const rfi = producer({
      onboardingStatus: "ready",
      compliance: { status: "approved_rfi", hasOpenRfi: true },
    });
    expect(dashboardView(rfi, [])).toBe("dashboard");
    expect(dashboardNotice(rfi, [])).toBe("rfi");
    expect(
      dashboardNotice({ ...rfi, compliance: { status: "approved_rfi", hasOpenRfi: false } }, []),
    ).toBeNull();
  });
});

describe("salesTrend", () => {
  it("compares with the previous period, rounding to whole percent", () => {
    expect(salesTrend(182, 162)).toEqual({ direction: "positive", percent: 12 });
    expect(salesTrend(80, 100)).toEqual({ direction: "negative", percent: 20 });
    expect(salesTrend(100, 100)).toEqual({ direction: "neutral", percent: 0 });
  });

  it("has nothing to compare with when nothing sold before", () => {
    expect(salesTrend(50, 0)).toBeNull();
    expect(salesTrend(0, 0)).toBeNull();
  });
});

describe("setupSteps", () => {
  const states = (steps: ReturnType<typeof setupSteps>) =>
    steps.map((step) => `${step.state}:${step.detail}`);
  const none = { termsAccepted: false, rfiDeadline: null };

  it("starts with the account being prepared and the terms to accept", () => {
    expect(states(setupSteps(producer({ stellar: { status: "pending" } }), none))).toEqual([
      "in_progress:Preparando…",
      "current:Agora",
      "pending:Nome, CPF e endereço",
      "pending:Documento, selfie e comprovante",
      "pending:Depois do envio",
    ]);
  });

  it("moves to the data once the terms were accepted, as in Configuração pendente", () => {
    expect(states(setupSteps(producer(), { termsAccepted: true, rfiDeadline: null }))).toEqual([
      "done:Pronta",
      "done:Aceitos",
      "current:Nome, CPF e endereço",
      "pending:Documento, selfie e comprovante",
      "pending:Depois do envio",
    ]);
  });

  it("follows the verification once the data was sent", () => {
    const after = (compliance: ProducerProfile["compliance"], fields = {}) =>
      states(setupSteps(producer({ compliance, ...fields }), { ...none, rfiDeadline: "3 nov" }));
    expect(after({ status: "verifying", hasOpenRfi: false })).toEqual([
      "done:Pronta",
      "done:Aceitos",
      "done:Preenchidos",
      "done:Enviados",
      "in_progress:Em análise",
    ]);
    expect(after({ status: "compliance_request", hasOpenRfi: true })[4]).toBe(
      "current:Responder até 3 nov",
    );
    expect(after({ status: "rejected", hasOpenRfi: false })[4]).toBe("error:Recusada");
    expect(
      after(
        { status: "approved", hasOpenRfi: false },
        { onboardingStatus: "wallet_registration_pending" },
      )[4],
    ).toBe("in_progress:Liberando o recebimento…");
  });

  it("reads the verification as the Recebimento's Etapas do once it is approved", () => {
    const approved = (fields: Partial<ProducerProfile>) =>
      states(
        setupSteps(
          producer({ compliance: { status: "approved", hasOpenRfi: false }, ...fields }),
          none,
        ),
      );
    // Aprovada · Conta a caminho (498:4248): approved, the account still on its way.
    expect(
      approved({ onboardingStatus: "stellar_pending", stellar: { status: "submitted" } }),
    ).toEqual([
      "in_progress:Preparando…",
      "done:Aceitos",
      "done:Preenchidos",
      "done:Enviados",
      "done:Aprovada",
    ]);
    expect(approved({ onboardingStatus: "ready" })[4]).toBe("done:Aprovada");
  });

  it("marks the account whose resume gave up, but not one already ready", () => {
    const stopped = { ...none, accountStopped: true };
    expect(setupSteps(producer({ stellar: { status: "pending" } }), stopped)[0]?.state).toBe(
      "error",
    );
    expect(setupSteps(producer({ stellar: { status: "active" } }), stopped)[0]?.detail).toBe(
      "Pronta",
    );
  });

  it("marks the account that could not be prepared", () => {
    expect(setupSteps(producer({ stellar: { status: "failed" } }), none)[0]).toEqual({
      key: "account",
      title: "Conta de recebimento",
      state: "error",
      detail: "Não deu para preparar",
    });
  });
});

describe("the step the setup stops at", () => {
  const step = (state: string) => ({ state }) as ReturnType<typeof setupSteps>[number];
  it("is the one to take now, then the one that failed, then the one on its way", () => {
    const [failed, waiting, current, pending] = ["error", "in_progress", "current", "pending"].map(
      step,
    ) as [never, never, never, never];
    expect(currentSetupStep([failed, waiting, current])).toBe(current);
    expect(currentSetupStep([waiting, failed, pending])).toBe(failed);
    expect(currentSetupStep([waiting, pending])).toBe(waiting);
    expect(currentSetupStep([step("done"), step("pending")])).toBeNull();
  });
});

describe("the events of the Painel", () => {
  const now = new Date("2026-10-06T12:00:00.000Z");
  const at = (
    id: string,
    startsAt: string,
    status: ProducerEvent["status"] = "published",
  ): ProducerEvent => ({ id, startsAt, status, endsAt: null }) as ProducerEvent;
  const soon = at("soon", "2026-10-12T00:00:00.000Z");
  const later = at("later", "2026-11-14T00:00:00.000Z");
  const over = at("over", "2026-09-01T00:00:00.000Z");
  const started = {
    ...at("started", "2026-10-06T10:00:00.000Z"),
    endsAt: "2026-10-06T20:00:00.000Z",
  };
  const draft = at("draft", "2026-11-05T00:00:00.000Z", "draft");
  const sale = { eventName: "Festival" } as RecentSale;

  it("invites to the next thing to do until the first sale", () => {
    expect(firstSale([], [], now)).toBe("first_event");
    expect(firstSale([over], [], now)).toBe("next_event");
    expect(firstSale([over, draft], [], now)).toBe("publish");
    expect(firstSale([draft, soon], [], now)).toBe("share");
    // Its sales are closed: there is no link worth sending.
    expect(firstSale([started], [], now)).toBe("next_event");
    expect(firstSale([over], [sale], now)).toBeNull();
  });

  it("lists up to three others, on sale before the drafts, without the one already shown", () => {
    const ids = (events: ProducerEvent[], shown: ProducerEvent | null) => {
      const others = otherEvents(events, shown, now);
      return [others.title, ...others.events.map((event) => event.id)];
    };
    expect(ids([draft, later, over, soon], soon)).toEqual(["Outros eventos", "later", "draft"]);
    expect(ids([soon, draft], soon)).toEqual(["Rascunhos", "draft"]);
    expect(ids([soon, over], soon)).toHaveLength(1);
    const many = [1, 2, 3, 4].map((day) => at(`e${day}`, `2026-12-0${day}T00:00:00.000Z`));
    expect(ids([...many, draft], null)).toEqual(["Outros eventos", "e1", "e2", "e3"]);
  });
});

describe("a sale that arrives", () => {
  const sale = (confirmedAt: string, quantity = 2): RecentSale => ({
    eventName: "Festival de Inverno",
    ticketTypeName: "Pista",
    quantity,
    subtotalCents: quantity * 12_000,
    confirmedAt,
  });
  const summary = (tickets: number, date = "2026-10-06", period = "30d"): SalesSummary =>
    ({
      period,
      tickets,
      salesCents: tickets * 12_000,
      daily: [
        { date: "2026-10-01", tickets: 1, salesCents: 0 },
        { date, tickets: 3, salesCents: 0 },
      ],
    }) as unknown as SalesSummary;
  const old = sale("2026-10-06T10:00:00.000Z");
  const fresh = sale("2026-10-06T11:00:00.000Z");

  it("is what was sold between two readings, with its lines", () => {
    const arrival = saleArrival(
      { summary: summary(10), recent: [old] },
      { summary: summary(12), recent: [fresh, old] },
    );
    expect(arrival).toMatchObject({ tickets: 2, salesCents: 24_000 });
    expect([...arrival!.keys]).toEqual([saleKeys([fresh])[0]]);
  });

  it("is nothing when nothing was sold, or the days are not the same", () => {
    const before = { summary: summary(10), recent: [old] };
    expect(saleArrival(before, before)).toBeNull();
    // A refund takes from the total.
    expect(saleArrival(before, { summary: summary(8), recent: [old] })).toBeNull();
    expect(
      saleArrival(before, { summary: summary(40, "2026-10-06", "90d"), recent: [] }),
    ).toBeNull();
    expect(saleArrival(before, { summary: summary(12, "2026-10-07"), recent: [] })).toBeNull();
  });

  it("names equal sales apart, the same as others arrive above them", () => {
    const twins = saleKeys([old, old]);
    expect(new Set(twins).size).toBe(2);
    expect(saleKeys([fresh, old, old]).slice(1)).toEqual(twins);
  });

  it("counts what was sold today", () => {
    expect(soldToday(summary(10))).toBe(3);
    expect(soldToday(null)).toBe(0);
  });
});
