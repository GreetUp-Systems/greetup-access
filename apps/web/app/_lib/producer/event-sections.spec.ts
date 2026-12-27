import type { EventDetail } from "../api/producer-events";
import {
  capacityPart,
  holdersPart,
  namePart,
  parseSection,
  placePart,
  whenPart,
} from "./event-sections";

const now = new Date("2026-10-05T12:00:00.000Z");

const event: EventDetail = {
  id: "e1",
  slug: "festival-de-inverno",
  name: "Festival de Inverno",
  description: "Uma noite de música ao vivo.",
  category: "festivals",
  coverUrl: "https://covers.test/e1.png",
  venueName: "Casa Fluida",
  city: { code: 3550308, name: "São Paulo", uf: "SP" },
  address: "Rua Augusta, 1200",
  startsAt: "2026-10-13T00:00:00.000Z",
  endsAt: "2026-10-13T05:00:00.000Z",
  capacity: 300,
  refundPolicy: "Reembolso integral até 7 dias antes do evento.",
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

describe("the parts of the event page (683:17623)", () => {
  it("say the name with its category, the place and how many people", () => {
    expect(namePart(event)).toEqual({
      value: "Festival de Inverno",
      detail: "Festivais",
      missing: false,
    });
    expect(placePart(event)).toEqual({
      value: "Casa Fluida",
      detail: "Rua Augusta, 1200 · São Paulo, SP",
      missing: false,
    });
    expect(capacityPart(event).value).toBe("300 pessoas");
    expect(capacityPart({ capacity: 1 }).value).toBe("1 pessoa");
    expect(capacityPart({ capacity: 12000 }).value).toBe("12.000 pessoas");
  });

  it("say what is missing to publish (Rascunho incompleto, 683:17371)", () => {
    expect(placePart({ ...event, city: null })).toEqual({
      value: "Casa Fluida",
      detail: "Falta a cidade",
      missing: true,
    });
    expect(namePart({ ...event, category: null })).toMatchObject({
      detail: "Falta a categoria",
      missing: true,
    });
  });

  it("say the city in place of a venue that was not given", () => {
    expect(placePart({ ...event, venueName: null })).toMatchObject({
      value: "São Paulo, SP",
      detail: "Rua Augusta, 1200",
    });
    expect(placePart({ ...event, venueName: null, address: null }).detail).toBe(
      "Sem local nem endereço",
    );
  });

  it("say what each buyer fills in", () => {
    expect(holdersPart(event).value).toBe("Nome, sobrenome e e-mail");
    expect(holdersPart({ requiresHolderDocument: true })).toEqual({
      value: "Nome, sobrenome, e-mail e CPF",
      detail: "Dados de quem vai",
      missing: false,
    });
  });

  it("say when it starts, when it ends and how far it is", () => {
    expect(whenPart(event, now)).toEqual({
      value: "Seg, 12 out · 21:00",
      detail: "Até ter, 13 out, 02:00 · faltam 7 dias",
      missing: false,
    });
    expect(whenPart({ ...event, endsAt: null }, now).detail).toBe("Faltam 7 dias");
    expect(whenPart({ ...event, endsAt: null }, new Date("2026-10-12T12:00:00.000Z")).detail).toBe(
      "É hoje",
    );
    expect(whenPart({ ...event, endsAt: null }, new Date("2026-10-20T12:00:00.000Z")).detail).toBe(
      "Já passou",
    );
  });
});

describe("parseSection", () => {
  it("takes the parts of ?editar= and nothing else", () => {
    expect(parseSection("data")).toBe("data");
    // The types are edited one by one, in the window of each.
    expect(parseSection("ingressos")).toBeNull();
    expect(parseSection("datas")).toBeNull();
    expect(parseSection(null)).toBeNull();
  });
});
