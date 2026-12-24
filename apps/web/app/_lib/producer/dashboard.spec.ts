import type { ProducerEvent, ProducerProfile } from "../api/producer";
import { dashboardNotice, dashboardView, salesTrend, setupSteps } from "./dashboard";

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
