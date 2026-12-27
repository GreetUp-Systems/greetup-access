import type { ProducerProfile } from "../api/producer";
import type { EventDetail } from "../api/producer-events";
import { publicationSummary, publishRequirements, verificationRequirement } from "./publication";

const now = new Date("2026-10-01T12:00:00.000Z");

const ready: ProducerProfile = {
  id: "p1",
  displayName: "Casa Fluida",
  onboardingStatus: "ready",
  compliance: { status: "approved", hasOpenRfi: false },
  stellar: { status: "active" },
};

const producer = (fields: Partial<ProducerProfile>): ProducerProfile => ({ ...ready, ...fields });
const pending = (status: ProducerProfile["compliance"]["status"]) => ({
  onboardingStatus: "compliance_pending" as const,
  compliance: { status, hasOpenRfi: status === "compliance_request" },
});

const event: EventDetail = {
  id: "e1",
  slug: "festival-de-inverno",
  name: "Festival de Inverno",
  description: null,
  category: "festivals",
  coverUrl: "https://covers.test/e1.png",
  venueName: "Casa Fluida",
  city: { code: 3550308, name: "São Paulo", uf: "SP" },
  address: null,
  startsAt: "2026-10-13T00:00:00.000Z",
  endsAt: null,
  capacity: 300,
  refundPolicy: null,
  status: "draft",
  door: null,
  publishedAt: null,
  cancelledAt: null,
  createdAt: "2026-09-01T12:00:00.000Z",
  updatedAt: "2026-09-01T12:00:00.000Z",
  ticketTypes: [
    { id: "t1", name: "Pista", description: null, priceCents: 12000, quantity: 120 },
    { id: "t2", name: "Camarote", description: null, priceCents: 24000, quantity: 30 },
  ],
  ticketMinPriceCents: 6000,
  requiresHolderDocument: false,
};

describe("verificationRequirement (E6), in the order of the table", () => {
  it("is done when the producer is ready", () => {
    expect(verificationRequirement(ready)).toMatchObject({
      state: "done",
      title: "Verificação aprovada",
      detail: null,
      action: null,
    });
  });

  it("leads a receiving account with an error to the Recebimento, before anything else", () => {
    expect(
      verificationRequirement(
        producer({ ...pending("compliance_request"), stellar: { status: "failed" } }),
      ),
    ).toMatchObject({
      state: "missing",
      title: "Conta de recebimento com erro",
      detail: "Prepare a conta de novo no Recebimento.",
      action: { label: "Resolver", target: { kind: "receiving" } },
      short: "Conta com erro",
    });
  });

  it("asks to answer BlindPay's request and to correct a refusal", () => {
    expect(verificationRequirement(producer(pending("compliance_request")))).toMatchObject({
      state: "missing",
      title: "Pedido de informações da BlindPay",
      detail: "Responda para a verificação seguir.",
      action: { label: "Responder" },
    });
    expect(verificationRequirement(producer(pending("rejected")))).toMatchObject({
      state: "missing",
      title: "Verificação recusada",
      detail: "Corrija os dados e envie de novo.",
      action: { label: "Corrigir" },
    });
  });

  it("waits on BlindPay's analysis and on the release, with nothing to do", () => {
    expect(verificationRequirement(producer(pending("verifying")))).toMatchObject({
      state: "waiting",
      title: "Verificação em análise",
      detail: "Publicar fica liberado quando a BlindPay aprovar.",
      action: null,
      short: "Em análise",
    });
    for (const fields of [
      { onboardingStatus: "wallet_registration_pending" as const },
      { onboardingStatus: "stellar_pending" as const, stellar: { status: "submitted" as const } },
      {
        onboardingStatus: "wallet_registration_pending" as const,
        compliance: { status: "approved_rfi" as const, hasOpenRfi: true },
      },
    ]) {
      expect(verificationRequirement(producer(fields))).toMatchObject({
        state: "waiting",
        title: "Liberando o recebimento",
        detail: "Publicar fica liberado em instantes.",
        short: "Quase liberado",
      });
    }
  });

  it("asks to finish the setup when nothing was sent", () => {
    expect(verificationRequirement(producer(pending(null)))).toMatchObject({
      state: "missing",
      title: "Verificação pendente",
      detail: "Termine a configuração do recebimento.",
      action: { label: "Configurar", target: { kind: "receiving" } },
    });
  });
});

describe("publishRequirements", () => {
  it("are six, all done for a ready producer and a complete event (683:17623)", () => {
    const summary = publicationSummary(publishRequirements(event, ready, now));
    expect(summary).toEqual({
      ready: 6,
      total: 6,
      title: "Pronto para publicar",
      pending: [],
      next: null,
    });
  });

  it("say what is missing and what solves it (683:17371)", () => {
    const summary = publicationSummary(
      publishRequirements({ ...event, coverUrl: null, city: null }, ready, now),
    );
    expect(summary).toMatchObject({ ready: 4, title: "Faltam 2 itens" });
    expect(
      summary.pending.map(({ title, action }) => [title, action?.label, action?.target]),
    ).toEqual([
      ["Capa do evento", "Enviar", { kind: "section", section: "capa" }],
      ["Cidade do evento", "Escolher", { kind: "section", section: "local" }],
    ]);
    expect(summary.next?.short).toBe("Falta a capa");
  });

  it("name only the category or the city that is missing, and lead to its part", () => {
    const missing = (fields: Partial<EventDetail>) =>
      publishRequirements({ ...event, ...fields }, ready, now)[2];
    expect(missing({ category: null })).toMatchObject({
      title: "Categoria do evento",
      action: { target: { section: "nome" } },
    });
    expect(missing({ category: null, city: null })).toMatchObject({
      title: "Categoria e cidade",
      action: { target: { section: "nome" } },
    });
  });

  it("ask for a type, a date in the future and types within the capacity", () => {
    const pendingOf = (fields: Partial<EventDetail>) =>
      publicationSummary(publishRequirements({ ...event, ...fields }, ready, now)).pending;
    expect(pendingOf({ ticketTypes: [] })).toMatchObject([
      {
        title: "Um tipo de ingresso",
        action: { label: "Criar", target: { kind: "newTicketType" } },
      },
    ]);
    expect(pendingOf({ startsAt: now.toISOString() })).toMatchObject([
      { title: "Uma data no futuro", action: { target: { section: "data" } } },
    ]);
    expect(pendingOf({ capacity: 100 })).toMatchObject([
      { title: "Os tipos passam da lotação", action: { target: { kind: "ticketTypes" } } },
    ]);
  });

  it("are almost there when it is only to wait, with nothing to do (683:17811)", () => {
    const summary = publicationSummary(
      publishRequirements(event, producer(pending("verifying")), now),
    );
    expect(summary).toMatchObject({ ready: 5, title: "Quase lá" });
    expect(summary.next).toMatchObject({ short: "Em análise", action: null });
  });

  it("offer first what is solved here, before what is waited for", () => {
    const summary = publicationSummary(
      publishRequirements({ ...event, coverUrl: null }, producer(pending("verifying")), now),
    );
    expect(summary).toMatchObject({ ready: 4, title: "Faltam 2 itens" });
    expect(summary.next?.key).toBe("cover");
  });
});
