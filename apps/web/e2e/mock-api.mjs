// A stand-in for the Access API in the end-to-end tests (SPEC-014 §11). The event page is rendered on
// the server, so the browser's request interception would not reach it: both the Next.js server and
// the browser call this process instead. Fixtures follow the Figma example event.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const port = Number(process.env.MOCK_API_PORT ?? 3101);
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const day = 24 * 60 * 60 * 1000;
// The test session's token (app/_lib/e2e-session.ts).
const token = "e2e-session-token";

const base = {
  name: "Festival de Inverno",
  description:
    "Uma noite de música ao vivo e DJs na Casa Fluida, com cozinha de inverno e pista aberta até as 2h. As portas abrem às 21h.",
  venueName: "Casa Fluida",
  address: "Rua Augusta, 1200",
  city: { code: 3550308, name: "São Paulo", uf: "SP" },
  refundPolicy: "Reembolso integral até 7 dias antes do evento.",
  producer: { displayName: "Casa Fluida" },
  coverUrl: null,
};

const startsAt = new Date(Date.now() + 30 * day).toISOString();

// Checkout scenarios, one per ticket type of "Festival de Cenários": what creating the order, and
// then generating its Pix, answers. Each test asks for its own event, "festival-de-cenarios-<id>",
// whose ticket types are "<id>~<scenario>", so tests running side by side never share a state.
const scenarioTypes = [
  { id: "feliz", name: "Pista", priceCents: 12000 },
  { id: "minimo", name: "Meia", priceCents: 6000, create: [422, "purchase_below_minimum"] },
  { id: "maximo", name: "Mesa", priceCents: 450000, create: [422, "purchase_above_maximum"] },
  { id: "esgota", name: "Lote 1", priceCents: 12000, create: [409, "ticket_type_sold_out"] },
  { id: "falha", name: "Lote 2", priceCents: 12000, create: [409, "producer_not_ready_for_sales"] },
  { id: "total-muda", name: "Lote 3", priceCents: 12000, pix: ["total_changed"] },
  { id: "conexao", name: "Lote 4", priceCents: 12000, pix: ["connection"] },
  { id: "expira", name: "Lote 5", priceCents: 12000, pix: ["expired"] },
  {
    id: "expira-esgota",
    name: "Lote 6",
    priceCents: 12000,
    pix: ["expired"],
    recreate: "sold_out",
  },
  { id: "nao-conclui", name: "Lote 7", priceCents: 12000, pix: ["rejected"] },
  // Who uses each ticket (SPEC-019): the event's CPF, and what the list may be answered with.
  { id: "cpf", name: "Com CPF", priceCents: 12000, requiresHolderDocument: true },
  { id: "titular-expira", name: "Setor A", priceCents: 12000, holders: ["expired"] },
  {
    id: "titular-esgota",
    name: "Setor B",
    priceCents: 12000,
    holders: ["expired"],
    recreate: "sold_out",
  },
  { id: "titular-conexao", name: "Setor C", priceCents: 12000, holders: ["connection"] },
  { id: "titular-venceu", name: "Setor D", priceCents: 12000, lapsed: true },
];
const takenCpf = "11144477735";
const soldOut = new Set();

function event(slug) {
  const now = Date.now();
  const upcoming = { startsAt, endsAt: null };
  switch (slug) {
    case "festival-de-inverno":
      return {
        ...base,
        ...upcoming,
        // The poster and the shared link's image (SPEC-015 E7, SPEC-016 S13).
        coverUrl: coverUrl("inverno"),
        slug,
        status: "published",
        ticketTypes: [
          { id: "pista", name: "Pista", description: null, priceCents: 6000, available: 120 },
          { id: "camarote", name: "Camarote", description: null, priceCents: 12000, available: 2 },
          { id: "meia", name: "Meia-entrada", description: null, priceCents: 6000, available: 0 },
        ],
      };
    case "festival-cancelado":
      return { ...base, ...upcoming, slug, status: "cancelled", ticketTypes: [] };
    case "festival-comecou":
      return {
        ...base,
        slug,
        status: "published",
        startsAt: new Date(now - 60 * 60 * 1000).toISOString(),
        endsAt: new Date(now + 4 * 60 * 60 * 1000).toISOString(),
        ticketTypes: [
          { id: "pista", name: "Pista", description: null, priceCents: 6000, available: 120 },
        ],
      };
    default:
      return slug.startsWith("festival-de-cenarios-")
        ? {
            ...base,
            ...upcoming,
            name: "Festival de Cenários",
            slug,
            status: "published",
            ticketTypes: scenarioTypes.map((type) => {
              const id = `${slug.slice("festival-de-cenarios-".length)}~${type.id}`;
              return {
                id,
                name: type.name,
                description: null,
                priceCents: type.priceCents,
                available: soldOut.has(id) ? 0 : 50,
              };
            }),
          }
        : listedEvent(slug);
  }
}

// --- The public listing (SPEC-016 §8): the events of the site's Figma, by days from today.
// [slug, name, days from today, venue, city, price in reais (0 is sold out), category, sold in the
// last 7 days, published days ago, has a cover]
const listedEvents = [
  ["riso-solto", "Riso Solto", 0, "Teatro da Praça", "bh", 60, "standup", 9, 40, true],
  [
    "cine-ao-ar-livre",
    "Cine ao Ar Livre",
    1,
    "Praça Central",
    "portoAlegre",
    60,
    "festivals",
    12,
    40,
    true,
  ],
  ["subsolo", "Subsolo", 1, "Clube Subsolo", "saoPaulo", 70, "parties", 21, 40, true],
  ["samba-no-pe", "Samba no Pé", 20, "Lapa", "rio", 60, "shows", 34, 40, true],
  ["sunset-sessions", "Sunset Sessions", 21, "Terraço Alto", "recife", 0, "parties", 5, 40, true],
  [
    "festival-de-inverno",
    "Festival de Inverno",
    30,
    "Casa Fluida",
    "saoPaulo",
    120,
    "festivals",
    48,
    40,
    true,
  ],
  ["noite-de-jazz", "Noite de Jazz", 41, "Blue Note", "rio", 140, "shows", 30, 40, true],
  ["o-ultimo-ato", "O Último Ato", 42, "Teatro Paulista", "saoPaulo", 90, "theater", 18, 40, true],
  ["feira-criativa", "Feira Criativa", 43, "Parque da Cidade", "curitiba", 60, "food", 7, 4, true],
  ["asfalto", "Asfalto", 44, "Galpão 9", "saoPaulo", 80, "shows", 11, 3, true],
  [
    "corrida-noturna-10k",
    "Corrida Noturna 10K",
    45,
    "Aterro do Flamengo",
    "rio",
    95,
    "sports",
    8,
    2,
    true,
  ],
  [
    "encontro-de-makers",
    "Encontro de Makers",
    80,
    "Porto Digital",
    "recife",
    210,
    "courses",
    3,
    1,
    true,
  ],
  [
    "oficina-de-ceramica",
    "Oficina de Cerâmica",
    81,
    "Ateliê Barro",
    "curitiba",
    180,
    "courses",
    0,
    30,
    false,
  ],
];
const listedCities = {
  saoPaulo: { code: 3550308, name: "São Paulo", uf: "SP" },
  rio: { code: 3304557, name: "Rio de Janeiro", uf: "RJ" },
  bh: { code: 3106200, name: "Belo Horizonte", uf: "MG" },
  portoAlegre: { code: 4314902, name: "Porto Alegre", uf: "RS" },
  recife: { code: 2611606, name: "Recife", uf: "PE" },
  curitiba: { code: 4106902, name: "Curitiba", uf: "PR" },
};
const fold = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** A day of Brasília (UTC-3), as the API counts them. */
const dayInBrasilia = (days) => new Date(Date.now() - 3 * 60 * 60 * 1000 + days * day);
const isoDay = (days) => dayInBrasilia(days).toISOString().slice(0, 10);

function listing() {
  return listedEvents.map(
    ([slug, name, days, venueName, city, price, category, sold, published, cover]) => ({
      sold,
      published,
      date: isoDay(days),
      item: {
        slug,
        name,
        coverUrl: cover ? coverUrl(slug) : null,
        category,
        startsAt: `${isoDay(days + 1)}T00:00:00.000Z`,
        venueName,
        city: listedCities[city],
        minPriceCents: price === 0 ? null : price * 100,
        soldOut: price === 0,
        producerName: venueName,
      },
    }),
  );
}

const bandOf = (cents) => (cents <= 10000 ? "lt100" : cents <= 20000 ? "100to200" : "gt200");
function daysOf(when, query) {
  const weekday = dayInBrasilia(0).getUTCDay();
  const toSunday = (7 - weekday) % 7;
  const friday = weekday === 0 || weekday === 6 ? 0 : 5 - weekday;
  const monthEnd = dayInBrasilia(0);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  return {
    today: [isoDay(0), isoDay(0)],
    tomorrow: [isoDay(1), isoDay(1)],
    weekend: [isoDay(friday), isoDay(toSunday)],
    week: [isoDay(0), isoDay(toSunday)],
    month: [isoDay(0), monthEnd.toISOString().slice(0, 10)],
    range: [query.get("from"), query.get("to")],
  }[when];
}

function filtered(query, without = []) {
  const read = (name) => (without.includes(name) ? null : query.get(name));
  const [q, city, when, category, price] = ["q", "city", "when", "category", "price"].map(read);
  const days = when === null ? null : daysOf(when, query);
  return listing().filter(({ item, date }) => {
    const text = [item.name, item.venueName, item.city.name, item.producerName].join(" ");
    return (
      (q === null || fold(text).includes(fold(q))) &&
      (city === null || item.city.code === Number(city)) &&
      (days === null || (date >= days[0] && date <= days[1])) &&
      (category === null || item.category === category) &&
      (price === null || (item.minPriceCents !== null && bandOf(item.minPriceCents) === price))
    );
  });
}

const tally = (keys) => {
  const counts = new Map();
  for (const key of keys) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].sort(([, a], [, b]) => b - a);
};

function citiesOf(events) {
  return tally(events.map(({ item }) => item.city.code)).map(([code, count]) => ({
    ...Object.values(listedCities).find((city) => city.code === code),
    count,
  }));
}

/** The answer of a route of the listing; null when the URL is another. */
function listingRoute(path, query) {
  const bySales = (events) => [...events].sort((a, b) => b.sold - a.sold);
  switch (path) {
    case "/api/public/events": {
      const events = filtered(query);
      const sorted = query.get("sort") === "popular" ? bySales(events) : events;
      const start = Number(query.get("cursor") ?? 0);
      const end = start + Number(query.get("limit") ?? 12);
      return {
        items: sorted.slice(start, end).map(({ item }) => item),
        nextCursor: end < sorted.length ? String(end) : null,
        total: sorted.length,
      };
    }
    case "/api/public/events/facets": {
      const when = new URLSearchParams(query);
      const counted = (preset) => {
        when.set("when", preset);
        return filtered(when).length;
      };
      const prices = filtered(query, ["price"]).filter(({ item }) => !item.soldOut);
      return {
        total: filtered(query).length,
        when: Object.fromEntries(
          ["today", "tomorrow", "weekend", "week", "month"].map((preset) => [
            preset,
            counted(preset),
          ]),
        ),
        categories: tally(filtered(query, ["category"]).map(({ item }) => item.category)).map(
          ([category, count]) => ({ category, count }),
        ),
        prices: ["lt100", "100to200", "gt200"].map((band) => ({
          band,
          count: prices.filter(({ item }) => bandOf(item.minPriceCents) === band).length,
        })),
      };
    }
    case "/api/public/cities": {
      const name = fold(query.get("query") ?? "");
      return citiesOf(filtered(query)).filter((city) => fold(city.name).includes(name));
    }
    case "/api/public/cities/nearest":
      // Two decimals at most: where the person is never leaves the browser (S24).
      return /^-?\d+(\.\d{1,2})?$/.test(query.get("lat") ?? "")
        ? { city: citiesOf(listing()).find((city) => city.name === "Recife") }
        : null;
    case "/api/public/home": {
      const events = filtered(query);
      const items = (list, count) => list.slice(0, count).map(({ item }) => item);
      return {
        featured: items(
          bySales(events).filter(({ item }) => item.coverUrl !== null),
          5,
        ),
        upcoming: items(events, 8),
        recent: items(
          events
            .filter(({ published }) => published <= 14)
            .sort((a, b) => b.published - a.published),
          4,
        ),
        cities: citiesOf(listing()).map((city) => ({
          ...city,
          coverUrl: bySales(listing()).find(({ item }) => item.city.code === city.code).item
            .coverUrl,
        })),
      };
    }
    default:
      return null;
  }
}

/** The page of a listed event, the way the others are. */
function listedEvent(slug) {
  const found = listing().find(({ item }) => item.slug === slug)?.item;
  if (found === undefined) {
    return null;
  }
  const { name, coverUrl: cover, venueName, city, startsAt: starts, minPriceCents } = found;
  return {
    ...base,
    slug,
    name,
    coverUrl: cover,
    venueName,
    city,
    startsAt: starts,
    endsAt: null,
    producer: { displayName: found.producerName },
    status: "published",
    ticketTypes: [
      {
        id: `${slug}-pista`,
        name: "Pista",
        description: null,
        priceCents: minPriceCents ?? 6000,
        available: minPriceCents === null ? 0 : 50,
      },
    ],
  };
}

// --- Purchases (SPEC-005 §9), for the test session's buyer only.
const purchases = new Map();
const byKey = new Map();

// The API's view: the record without the scenario's bookkeeping.
function view(record) {
  const purchase = { ...record };
  delete purchase.pixPlan;
  delete purchase.pixAttempts;
  delete purchase.holdersPlan;
  return purchase;
}

function newPurchase(ticketTypeId, type, quantity) {
  // Only the first order of a type follows the scenario: the one the app creates again succeeds.
  const first = ![...purchases.values()].some((p) => p.ticketTypeId === ticketTypeId);
  const namespace = ticketTypeId.split("~")[0];
  const subtotalCents = type.priceCents * quantity;
  const serviceFeeCents = Math.round(subtotalCents / 10);
  const record = {
    id: randomUUID(),
    status: "initiated",
    eventId: namespace,
    ticketTypeId,
    event: {
      slug: `festival-de-cenarios-${namespace}`,
      name: "Festival de Cenários",
      startsAt,
      endsAt: null,
      venueName: base.venueName,
      address: base.address,
    },
    ticketType: { id: ticketTypeId, name: type.name },
    quantity,
    unitPriceCents: type.priceCents,
    subtotalCents,
    serviceFeeCents,
    totalCents: subtotalCents + serviceFeeCents,
    pixCode: null,
    paymentReceived: false,
    createdAt: new Date().toISOString(),
    tickets: [],
    reservedUntil: new Date(Date.now() + (type.lapsed === true ? 0 : 600_000)).toISOString(),
    requiresHolderDocument: type.requiresHolderDocument === true,
    holders: [],
    holdersPlan: first ? [...(type.holders ?? [])] : [],
    pixPlan: first ? (type.pix ?? []) : [],
    pixAttempts: 0,
  };
  purchases.set(record.id, record);
  return record;
}

function createPurchase(body, key) {
  const ticketTypeId = String(body.ticketTypeId ?? "");
  const type = scenarioTypes.find((candidate) => ticketTypeId.endsWith(`~${candidate.id}`));
  if (type === undefined) {
    return [404, { code: "ticket_type_not_available", message: "" }];
  }
  if (byKey.has(key)) {
    return [201, view(purchases.get(byKey.get(key)))];
  }
  const recreating = [...purchases.values()].some((p) => p.ticketTypeId === ticketTypeId);
  if (type.recreate === "sold_out" && recreating) {
    soldOut.add(ticketTypeId);
    return [409, { code: "ticket_type_sold_out", message: "" }];
  }
  if (type.create !== undefined) {
    if (type.create[1] === "ticket_type_sold_out") {
      soldOut.add(ticketTypeId);
    }
    return [type.create[0], { code: type.create[1], message: "" }];
  }
  const record = newPurchase(ticketTypeId, type, body.quantity);
  byKey.set(key, record.id);
  return [201, view(record)];
}

/** The whole list, checked as the API does (SPEC-019 §6). */
function saveHolders(record, body) {
  if (record.status !== "initiated") {
    return [409, { code: "purchase_holders_locked", message: "" }];
  }
  const outcome = record.holdersPlan.shift();
  if (outcome === "expired") {
    record.status = "payment_failed";
    return [409, { code: "purchase_expired", message: "" }];
  }
  if (outcome === "connection") {
    return [503, { code: "unavailable", message: "" }];
  }
  const holders = Array.isArray(body.holders) ? body.holders : [];
  const errors = holders.flatMap((holder, index) =>
    ["firstName", "lastName", "email"]
      .concat(record.requiresHolderDocument ? ["document"] : [])
      .filter((field) => typeof holder[field] !== "string" || holder[field].trim().length < 2)
      .map((field) => ({ position: index + 1, field })),
  );
  if (holders.length !== record.quantity || errors.length > 0) {
    return [400, { code: "invalid_holders", message: "", errors }];
  }
  // One CPF already has a ticket of the event, in someone else's order.
  const positions = holders.flatMap((holder, index) =>
    record.requiresHolderDocument && holder.document === takenCpf ? [index + 1] : [],
  );
  if (positions.length > 0) {
    return [409, { code: "holder_document_repeated", message: "", positions }];
  }
  record.holders = holders.map(({ firstName, lastName, email, document }) => ({
    firstName,
    lastName,
    email,
    document: record.requiresHolderDocument ? document : null,
  }));
  return [200, view(record)];
}

// The "Este é meu": the account's e-mail, and the name it last used.
const holderSuggestion = {
  firstName: "Marina",
  lastName: "Alves",
  email: "comprador@example.com",
};

function createPix(record, body) {
  // No Pix without every holder, whatever the screen did (SPEC-019 T1).
  if (record.holders.length !== record.quantity) {
    return [409, { code: "purchase_holders_missing", message: "" }];
  }
  record.pixAttempts += 1;
  const outcome = record.pixPlan[record.pixAttempts - 1];
  if (outcome === "total_changed") {
    record.serviceFeeCents += 180;
    record.totalCents += 180;
    return [409, { code: "purchase_total_changed", message: "", purchase: view(record) }];
  }
  if (outcome === "connection") {
    return [503, { code: "payment_provider_unavailable", message: "" }];
  }
  if (outcome === "expired") {
    record.status = "payment_failed";
    return [409, { code: "purchase_expired", message: "" }];
  }
  if (outcome === "rejected") {
    record.status = "payment_failed";
    return [422, { code: "payment_rejected", message: "" }];
  }
  if (body.expectedTotalCents !== record.totalCents) {
    return [409, { code: "purchase_total_changed", message: "", purchase: view(record) }];
  }
  record.status = "awaiting_payment";
  record.pixCode = `00020126580014br.gov.bcb.pix0136${record.id}5204000053039865802BR6304ABCD`;
  return [200, view(record)];
}

// --- Following the order (SPEC-008 §7). The tests move it forward through the /__test routes
// below, as the BlindPay webhook and the MintTicketWorker would, and the streams open for it hear
// each stage change, closing on a final one, like the API.
const stages = {
  initiated: "order_placed",
  awaiting_payment: "awaiting_payment",
  payment_confirmed: "payment_confirmed",
  ticket_issued: "ticket_issued",
  payment_failed: "not_completed",
  payment_refunded: "not_completed",
};
const stageOf = (record) =>
  record.status === "awaiting_payment" && record.paymentReceived
    ? "payment_received"
    : stages[record.status];
const finalStages = new Set(["ticket_issued", "not_completed"]);
const streams = new Map();
let lastTokenId = 41;

function openStream(record, response) {
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const open = streams.get(record.id) ?? new Set();
  streams.set(record.id, open);
  open.add(response);
  response.on("close", () => open.delete(response));
  emitStage(record, response);
}

function emitStage(record, response) {
  const stage = stageOf(record);
  const data = { purchaseId: record.id, stage, status: record.status };
  response.write(`event: status\ndata: ${JSON.stringify(data)}\n\n`);
  if (finalStages.has(stage)) {
    response.end();
  }
}

function moved(record) {
  for (const response of streams.get(record.id) ?? []) {
    emitStage(record, response);
  }
}

const advance = {
  // The Pix arrived at BlindPay; its delivery to the producer comes next.
  receive(record) {
    record.paymentReceived = true;
    moved(record);
  },
  // The payin confirmed: the tickets wait for their mint.
  pay(record) {
    record.status = "payment_confirmed";
    record.paymentReceived = true;
    record.pixCode = null;
    record.tickets = Array.from({ length: record.quantity }, () => ({
      id: randomUUID(),
      status: "pending_mint",
      tokenId: null,
    }));
    moved(record);
  },
  // Every ticket minted.
  issue(record) {
    record.status = "ticket_issued";
    record.tickets = record.tickets.map((ticket) => {
      lastTokenId += 1;
      return { ...ticket, status: "issued", tokenId: lastTokenId };
    });
    moved(record);
  },
  fail(record) {
    record.status = "payment_failed";
    record.pixCode = null;
    moved(record);
  },
  // The Pix went back to who paid it.
  refund(record) {
    record.status = "payment_refunded";
    record.paymentReceived = true;
    record.pixCode = null;
    moved(record);
  },
  // The stream ran its 15 minutes: it says so and closes; the order stays as it is.
  timeout(record) {
    for (const response of streams.get(record.id) ?? []) {
      response.write(`event: timeout\ndata: ${JSON.stringify({ purchaseId: record.id })}\n\n`);
      response.end();
    }
  },
};

const holderNameOf = (holder) =>
  holder === undefined ? null : `${holder.firstName} ${holder.lastName}`;

// The ticket view of SPEC-008 §5, with its QR token once issued.
function ticketView(record, ticket) {
  const minted = ticket.status === "issued";
  return {
    id: ticket.id,
    status: ticket.status,
    code: minted ? `AX-${String(ticket.tokenId).padStart(4, "0")}` : null,
    event: {
      id: record.eventId,
      status: "published",
      coverUrl: null,
      city: cities.saoPaulo,
      requiresHolderDocument: record.requiresHolderDocument,
      ...record.event,
    },
    ticketType: record.ticketType,
    checkedInAt: null,
    holderName: holderNameOf(record.holders[record.tickets.indexOf(ticket)]),
    purchaseId: record.id,
    issuedAt: minted ? new Date().toISOString() : null,
    onchain: minted
      ? { contractId: "CTICKET", tokenId: ticket.tokenId, transactionHash: null, explorerUrl: null }
      : null,
    qrToken: minted ? `qr.${ticket.id}.e2e` : null,
  };
}

// --- Meus ingressos (SPEC-014 9D). A buyer scenario rides on the token, like the producer's:
// "e2e-session-token:buyer:<scenario>" (app/_lib/e2e-session.ts). The events follow the Figma
// screens, at days from today; the covers come from this process, so the cards load offline.
const coverColors = {
  inverno: ["#3b0f3a", "#c63fa0"],
  jazz: ["#0f1b3d", "#e8c26a"],
  feira: ["#fdf3e1", "#ff7a3d"],
  makers: ["#c9f0df", "#ff6b57"],
  // The public listing's.
  "riso-solto": ["#c8a705", "#17120a"],
  "cine-ao-ar-livre": ["#141b45", "#f3e6c4"],
  subsolo: ["#0a120a", "#a5f04a"],
  "samba-no-pe": ["#e23a3f", "#ffcf3f"],
  "sunset-sessions": ["#c86073", "#ffb35c"],
  "noite-de-jazz": ["#0f1b3d", "#e8c26a"],
  "o-ultimo-ato": ["#5a1016", "#f3dcc4"],
  "feira-criativa": ["#fdf3e1", "#ff7a3d"],
  asfalto: ["#2b2b2b", "#ff7a00"],
  "corrida-noturna-10k": ["#1877f2", "#0c1c4d"],
  "encontro-de-makers": ["#c9f0df", "#ff6b57"],
};

function coverSvg(name) {
  const [background, accent] = coverColors[name] ?? ["#2a1028", "#c63fa0"];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${background}"/><circle cx="980" cy="300" r="260" fill="${accent}"/></svg>`;
}

const coverUrl = (name) => `http://localhost:${port}/covers/${name}.svg`;

const buyerCities = {
  saoPaulo: { code: 3550308, name: "São Paulo", uf: "SP" },
  rio: { code: 3304557, name: "Rio de Janeiro", uf: "RJ" },
  curitiba: { code: 4106902, name: "Curitiba", uf: "PR" },
  recife: { code: 2611606, name: "Recife", uf: "PE" },
  salvador: { code: 2927408, name: "Salvador", uf: "BA" },
  bh: { code: 3106200, name: "Belo Horizonte", uf: "MG" },
  campinas: { code: 3509502, name: "Campinas", uf: "SP" },
};

// [key, name, days from today, venue, address, city, has a cover, status, its tickets' types]
const buyerEvents = [
  [
    "inverno",
    "Festival de Inverno",
    6,
    "Casa Fluida",
    "Rua Augusta, 1200",
    "saoPaulo",
    true,
    "published",
    ["Pista", "Pista"],
  ],
  [
    "jazz",
    "Noite de Jazz",
    30,
    "Blue Note",
    "Av. Atlântica, 1910",
    "rio",
    true,
    "published",
    ["Pista"],
  ],
  [
    "feira",
    "Feira Criativa",
    39,
    "Parque da Cidade",
    "Rua Eng. Ostoja Roguski, 690",
    "curitiba",
    true,
    "published",
    ["Geral"],
  ],
  [
    "makers",
    "Encontro de Makers",
    104,
    "Porto Digital",
    "Rua do Apolo, 181",
    "recife",
    true,
    "published",
    ["Geral"],
  ],
  [
    "verao",
    "Show de Verão",
    -40,
    "Concha Acústica",
    "Ladeira da Fonte, s/n",
    "salvador",
    false,
    "published",
    ["Pista"],
  ],
  [
    "foto",
    "Workshop de Foto",
    -10,
    "Estúdio Luz",
    "Rua Sergipe, 1440",
    "bh",
    false,
    "cancelled",
    ["Pista", "Pista"],
  ],
  [
    "junina",
    "Festa Junina",
    -110,
    "Arraial do Largo",
    "Largo do Rosário, 1",
    "campinas",
    false,
    "published",
    ["Pista"],
  ],
  [
    "poesia",
    "Noite de Poesia",
    -150,
    "Livraria Aurora",
    "Rua Fradique Coutinho, 900",
    "saoPaulo",
    false,
    "published",
    ["Pista"],
  ],
];

// Ticket ids are UUID v4, like the API's; another person's ticket answers 404.
const buyerTicketId = (event, index) =>
  `9d000000-0000-4000-8000-${String(event * 10 + index + 1).padStart(12, "0")}`;

// Who uses the first event's two tickets; the other events were bought before the holders existed.
const buyerHolders = ["Marina Alves", "João Pedro Teixeira"];
// The changes of holder of each session (SPEC-019 T8), by authorization and ticket.
const changedHolders = new Map();
const enteredAt = () => new Date(new Date().setUTCHours(0, 42, 0, 0)).toISOString();

function buyerTickets(scenario, reads) {
  const today = Date.now();
  const tickets = [];
  buyerEvents.forEach(([key, name, days, venueName, address, city, cover, status, types], e) => {
    const startsAt = new Date(today + days * day);
    startsAt.setUTCMinutes(0, 0, 0);
    // The first event on its day: "soon" starts in 3 h 20 min, "today" started half an hour ago.
    const onTheDay = e === 0 && ["soon", "today", "entering"].includes(scenario);
    if (onTheDay) {
      startsAt.setTime(today + (scenario === "soon" ? 200 : -30) * 60_000);
    }
    if (scenario === "past" && days >= 0 && status !== "cancelled") {
      return;
    }
    const event = {
      id: `9d000000-0000-4000-9000-${String(e + 1).padStart(12, "0")}`,
      slug: key,
      name,
      status,
      startsAt: startsAt.toISOString(),
      endsAt: onTheDay ? new Date(today + 10 * 3_600_000).toISOString() : null,
      venueName,
      address,
      coverUrl: cover ? coverUrl(key) : null,
      city: buyerCities[city],
      requiresHolderDocument: e === 0 && scenario === "cpf",
    };
    types.forEach((typeName, index) => {
      // "issuing": the first event's second ticket is still being issued until its third read;
      // "issuing-all": both of them.
      const issuing =
        e === 0 &&
        reads < 3 &&
        (scenario === "issuing-all" || (scenario === "issuing" && index === 1));
      const tokenId = 42 + e * 10 + index;
      // "used": the first ticket went in; "entering", on the day: it goes in on its third read.
      const used =
        e === 0 && index === 0 && (scenario === "used" || (scenario === "entering" && reads >= 3));
      tickets.push({
        id: buyerTicketId(e, index),
        status: issuing ? "pending_mint" : used ? "used" : "issued",
        checkedInAt: used ? enteredAt() : null,
        holderName: e === 0 ? buyerHolders[index] : null,
        code: issuing ? null : `AX-${String(tokenId).padStart(4, "0")}`,
        event,
        ticketType: { id: `${key}-${typeName.toLowerCase()}`, name: typeName },
        purchaseId: `9d000000-0000-4000-a000-${String(e + 1).padStart(12, "0")}`,
        issuedAt: issuing ? null : new Date(today - (30 - index) * day).toISOString(),
        onchain: issuing
          ? null
          : { contractId: "CTICKET", tokenId, transactionHash: null, explorerUrl: null },
        // The API signs the token of any issued ticket, cancelled event or not (SPEC-014 M3).
        qrToken: issuing || used ? null : `qr.${buyerTicketId(e, index)}.e2e`,
      });
    });
  });
  return tickets;
}

function withoutQr(ticket) {
  const listed = { ...ticket };
  delete listed.qrToken;
  return listed;
}

// "<scenario>~<test>": what follows "~" keeps the reads of tests running side by side apart.
function buyerScenario(authorization) {
  const prefix = `Bearer ${token}:buyer:`;
  return authorization?.startsWith(prefix)
    ? authorization.slice(prefix.length).split("~")[0]
    : undefined;
}

function ticketFound(ticket) {
  return ticket === undefined ? [404, { code: "ticket_not_found", message: "" }] : [200, ticket];
}

// GET /api/me/tickets and /api/me/tickets/:id.
function myTickets(authorization, ticketId) {
  const scenario = buyerScenario(authorization);
  const key = `${authorization} ${ticketId ?? "list"}`;
  const reads = (calls.get(key) ?? 0) + 1;
  calls.set(key, reads);
  if (scenario === undefined) {
    // The checkout's buyer: the tickets of the orders paid in this run.
    const tickets = [...purchases.values()].flatMap((record) =>
      record.tickets.map((ticket) => ticketView(record, ticket)),
    );
    return ticketId === undefined
      ? [200, { tickets: tickets.map(withoutQr) }]
      : ticketFound(tickets.find((ticket) => ticket.id === ticketId));
  }
  if (scenario === "expired") {
    return [401, { code: "invalid_auth_token", message: "" }];
  }
  if (ticketId === undefined) {
    if (scenario === "failure-once" && reads === 1) {
      return unavailable;
    }
    const tickets = scenario === "empty" ? [] : buyerTickets(scenario, 0);
    return [200, { tickets: tickets.map(withoutQr) }];
  }
  const found = buyerTickets(scenario, reads).find((ticket) => ticket.id === ticketId);
  return ticketFound(
    found === undefined
      ? undefined
      : { ...found, ...changedHolders.get(`${authorization} ${ticketId}`) },
  );
}

/** PUT /api/me/tickets/:id/holder, checked as the API does (SPEC-019 §6). */
function changeHolder(authorization, ticketId, body) {
  const scenario = buyerScenario(authorization);
  const ticket = buyerTickets(scenario, 0).find((each) => each.id === ticketId);
  const key = `${authorization} ${ticketId}`;
  if (ticket === undefined) {
    return ticketFound(undefined);
  }
  if (scenario === "late") {
    changedHolders.set(key, { status: "used", checkedInAt: enteredAt(), qrToken: null });
    return [409, { code: "ticket_already_used", message: "" }];
  }
  if (scenario === "change-failure" && !changedHolders.has(key)) {
    changedHolders.set(key, {});
    return unavailable;
  }
  if (ticket.event.requiresHolderDocument && body?.document === takenCpf) {
    return [409, { code: "holder_document_repeated", message: "" }];
  }
  changedHolders.set(key, { holderName: holderNameOf(body), qrToken: `qr.${ticketId}.changed` });
  return [200, { ...ticket, ...changedHolders.get(key) }];
}

// --- The producer system (SPEC-015 §6). The test session names its scenario after the token,
// "e2e-session-token:<scenario>" (app/_lib/e2e-session.ts); fixtures follow the Figma screens.
const week = 7 * day;

// The Figma dates while the first of them (Festival de Inverno) is at least a day ahead, then the
// same weekday and hour in a later week. Every date moves by the same weeks, so the events keep
// their order.
function ahead(iso) {
  const late = Date.now() + day - Date.parse("2026-10-13T00:00:00.000Z");
  const weeks = Math.max(0, Math.ceil(late / week));
  return new Date(Date.parse(iso) + weeks * week).toISOString();
}

function weeksAgo(weeks, hourUtc) {
  const date = new Date(Date.now() - weeks * week);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

const cities = {
  saoPaulo: { code: 3550308, name: "São Paulo", uf: "SP" },
  curitiba: { code: 4106902, name: "Curitiba", uf: "PR" },
  rio: { code: 3304557, name: "Rio de Janeiro", uf: "RJ" },
  bh: { code: 3106200, name: "Belo Horizonte", uf: "MG" },
};

/** The door of a published event (SPEC-009 C2): 12 h around it, or 24 h after a start without an end. */
function doorOf({ status, startsAt, endsAt }) {
  const at = (iso, hours) => new Date(Date.parse(iso) + hours * 60 * 60 * 1000).toISOString();
  return status === "published"
    ? { opensAt: at(startsAt, -12), closesAt: endsAt ? at(endsAt, 12) : at(startsAt, 24) }
    : null;
}

function producerEvent(fields) {
  const createdAt = new Date(Date.now() - 60 * day).toISOString();
  const event = {
    slug: fields.id,
    description: null,
    category: "festivals",
    coverUrl: null,
    address: null,
    endsAt: null,
    refundPolicy: null,
    status: "published",
    publishedAt: createdAt,
    cancelledAt: null,
    createdAt,
    updatedAt: createdAt,
    soldTickets: 0,
    salesCents: 0,
    ...fields,
  };
  return { ...event, door: doorOf(event) };
}

/** The scenario's events, with what a test has sold in its own session. */
function withLiveSales(events, session) {
  const sold = liveSalesOf(session).sold.length;
  return events.map((event) =>
    event.id === "festival-de-inverno" && sold > 0
      ? {
          ...event,
          soldTickets: event.soldTickets + 2 * sold,
          salesCents: event.salesCents + 24_000 * sold,
        }
      : event,
  );
}

// À venda 2, Rascunhos 1 and Encerrados 4, as the tabs of Desktop · Eventos (307:2983).
function producerEvents() {
  return [
    producerEvent({
      id: "festival-de-inverno",
      name: "Festival de Inverno",
      venueName: "Casa Fluida",
      city: cities.saoPaulo,
      coverUrl: coverUrl("inverno"),
      startsAt: ahead("2026-10-13T00:00:00.000Z"),
      capacity: 300,
      soldTickets: 120,
      salesCents: 1_774_800,
    }),
    producerEvent({
      id: "feira-criativa",
      name: "Feira Criativa",
      category: "food",
      venueName: "Parque da Cidade",
      city: cities.curitiba,
      coverUrl: coverUrl("feira"),
      startsAt: ahead("2026-11-14T13:00:00.000Z"),
      capacity: 150,
      soldTickets: 62,
      salesCents: 409_200,
    }),
    producerEvent({
      id: "noite-de-jazz",
      name: "Noite de Jazz",
      category: "shows",
      status: "draft",
      publishedAt: null,
      coverUrl: coverUrl("jazz"),
      venueName: "Blue Note",
      city: cities.rio,
      startsAt: ahead("2026-11-05T23:00:00.000Z"),
      capacity: 200,
    }),
    producerEvent({
      id: "sunset-session",
      name: "Sunset Session",
      category: "parties",
      venueName: "Casa Fluida",
      city: cities.saoPaulo,
      startsAt: weeksAgo(2, 21),
      capacity: 250,
      soldTickets: 250,
      salesCents: 1_500_000,
    }),
    producerEvent({
      id: "baile-de-primavera",
      name: "Baile de Primavera",
      category: "parties",
      venueName: "Casa Fluida",
      city: cities.saoPaulo,
      startsAt: weeksAgo(5, 23),
      capacity: 300,
      soldTickets: 281,
      salesCents: 1_686_000,
    }),
    producerEvent({
      id: "mostra-de-curtas",
      name: "Mostra de Curtas",
      category: "theater",
      venueName: "Cine Belas Artes",
      city: cities.bh,
      startsAt: weeksAgo(9, 22),
      capacity: 120,
      soldTickets: 96,
      salesCents: 288_000,
    }),
    producerEvent({
      id: "feira-de-outono",
      name: "Feira de Outono",
      category: "food",
      status: "cancelled",
      cancelledAt: new Date(Date.now() - 20 * day).toISOString(),
      venueName: "Parque da Cidade",
      city: cities.curitiba,
      startsAt: ahead("2026-10-24T13:00:00.000Z"),
      capacity: 150,
    }),
  ];
}

const readyProducer = {
  id: "00000000-0000-4000-8000-0000000000aa",
  displayName: "Casa Fluida",
  onboardingStatus: "ready",
  compliance: { status: "approved", hasOpenRfi: false },
  stellar: { status: "active" },
};

// --- The Painel's sales (SPEC-015 §8), shaped as Desktop · Painel (284:1571): 182 tickets and
// R$ 21.840 in 30 days, 12% and 8% over the 30 days before, the best day four days ago. Each number is
// the day's tickets, at R$ 120 (Gráfico de vendas, 626:568).
const figmaBars = [
  2, 3, 2, 4, 3, 5, 6, 3, 4, 4, 3, 5, 7, 4, 3, 5, 6, 4, 5, 7, 5, 6, 4, 8, 9, 36, 8, 6, 9, 6,
];
const brasiliaDate = (instant) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);

function salesSummary(period, totals) {
  const days = { "7d": 7, "30d": 30, "90d": 90 }[period];
  const bars = Array.from(
    { length: days },
    (_, index) => figmaBars[(index + 30 - (days % 30)) % 30],
  );
  const weight = bars.reduce((sum, bar) => sum + bar, 0);
  const scale = totals === null ? 0 : days / 30;
  const salesCents = totals === null ? 0 : Math.round((2_184_000 * scale) / 100) * 100;
  const tickets = totals === null ? 0 : Math.round(182 * scale);
  const daily = bars.map((bar, index) => ({
    date: brasiliaDate(new Date(Date.now() - (days - 1 - index) * day)),
    tickets: Math.round((tickets * bar) / weight),
    salesCents: Math.round((salesCents * bar) / weight / 100) * 100,
  }));
  return {
    period,
    tickets,
    salesCents,
    previous:
      totals === null
        ? { tickets: 0, salesCents: 0 }
        : { tickets: Math.round(tickets / 1.12), salesCents: Math.round(salesCents / 1.08) },
    daily,
  };
}

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
const recentSales = () => [
  {
    eventName: "Festival de Inverno",
    ticketTypeName: "Pista",
    quantity: 2,
    subtotalCents: 24_000,
    confirmedAt: minutesAgo(5),
  },
  {
    eventName: "Festival de Inverno",
    ticketTypeName: "Camarote",
    quantity: 1,
    subtotalCents: 26_400,
    confirmedAt: minutesAgo(32),
  },
  {
    eventName: "Feira Criativa",
    ticketTypeName: "Geral",
    quantity: 3,
    subtotalCents: 19_800,
    confirmedAt: minutesAgo(60),
  },
  {
    eventName: "Festival de Inverno",
    ticketTypeName: "Pista",
    quantity: 1,
    subtotalCents: 12_000,
    confirmedAt: minutesAgo(120),
  },
];

// What a test moves in the sales of its own session, "<scenario>~<test>", through /__test/sales:
// each `sell` is 2 × Pista of the Festival de Inverno, now; `fail` breaks the readings until `work`.
const liveSales = new Map();
function liveSalesOf(session) {
  let live = liveSales.get(session);
  if (live === undefined) {
    // A test's own session keeps the times of its first reading: the same sales, line by line.
    live = { sold: [], failing: false, reads: 0, before: null };
    liveSales.set(session, live);
  }
  return live;
}
// BlindPay's request for information of the Figma screens (Pendência · Pergunta 1 to 3 de 3):
// a list and a file, a text, and a text with a format.
const rfiSections = [
  {
    title: "Proof of address",
    description:
      "The proof of address attached doesn't match the address provided. Please upload a new one.",
    fields: [
      {
        key: "proof_of_address_doc_type",
        label: "Proof of address type",
        required: true,
        items: [
          { label: "Utility bill", value: "UTILITY_BILL" },
          { label: "Bank statement", value: "BANK_STATEMENT" },
          { label: "Rental agreement", value: "RENTAL_AGREEMENT" },
        ],
      },
      {
        key: "proof_of_address_doc_file",
        label: "Proof of address file",
        required: true,
        regex: "^https://[^\\s]+$",
      },
    ],
  },
  {
    title: "Source of funds",
    description: "Please describe where the money you will receive from ticket sales comes from.",
    fields: [
      { key: "source_of_funds_description", label: "Source of funds description", required: true },
    ],
  },
  {
    title: "Website",
    description:
      "Please share the link to the page where you sell or promote your events. It must start with https://",
    fields: [{ key: "website", label: "Website", required: true, regex: "^https://" }],
  },
];
const openRfi = {
  id: "rfi_e2e",
  status: "pending",
  request: rfiSections,
  expiresAt: "2026-11-03T15:00:00.000Z",
  createdAt: "2026-10-07T15:00:00.000Z",
};

const unavailable = [503, { code: "http_503", message: "" }];
const noProducer = [404, { code: "producer_not_found", message: "" }];
const producerWith = (fields) => [200, { ...readyProducer, ...fields }];
const drafts = () => producerEvents().filter((event) => event.status === "draft");
const pending = (status, hasOpenRfi = false) => ({
  onboardingStatus: "compliance_pending",
  compliance: { status, hasOpenRfi },
});
// Calls per session token, for the scenarios that change after the first answer.
const calls = new Map();

// --- Criar perfil and the Recebimento (SPEC-015 15C). What each session did in this run: the
// profile created, the receiving account's activation, the verification sent and its keys.
const onboarding = new Map();
const activationHash = "e2".repeat(32);

function onboardingOf(session) {
  let state = onboarding.get(session);
  if (state === undefined) {
    state = {
      displayName: null,
      stellar: "not_started",
      kyc: undefined,
      createCalls: 0,
      customerKeys: [],
    };
    onboarding.set(session, state);
  }
  return state;
}

// The producer created in this run by Criar perfil, at the start of the Recebimento.
function createdProducer(state) {
  return {
    ...readyProducer,
    displayName: state.displayName,
    onboardingStatus: state.stellar === "active" ? "compliance_pending" : "stellar_pending",
    compliance: { status: state.kyc ?? null, hasOpenRfi: false },
    stellar: { status: state.stellar },
  };
}

// The refused attempt's data, for the new one (SPEC-015 §8, R2), with the reason of the Figma
// screen (Recebimento · Recusado).
const blurryReason = {
  code: "DOC_BLURRY",
  message: "The document image is blurry. Please upload a clearer photo of the front of the ID.",
};
const rejectedAttempt = {
  status: "rejected",
  reasons: [blurryReason],
  draft: {
    firstName: "Ana",
    lastName: "Souza",
    dateOfBirth: "1990-03-15",
    // As BlindPay gives it back: only the middle (SPEC-011 §3).
    taxId: "***.456.789-**",
    phoneNumber: "+5511912345678",
    addressLine1: "Rua Augusta, 1200",
    addressLine2: "Apto 42",
    city: "São Paulo",
    stateProvinceRegion: "SP",
    postalCode: "01310100",
    country: "BR",
    idDocCountry: "BR",
    idDocType: "ID_CARD",
    idDocNumber: "12.345.678-9",
    occupation: "Business owner or self-employed",
    estimatedAnnualRevenue: "0_99999",
    expectedMonthlyVolume: "1k_5k",
    sourceOfFundsDocType: "business_income",
    sourceOfWealth: "business_dividends_or_profits",
    proofOfAddressDocType: "UTILITY_BILL",
  },
};

// Recusado · Vários motivos and Sem motivo (501:5276, 520:11765).
const severalReasonsAttempt = {
  ...rejectedAttempt,
  reasons: [
    blurryReason,
    { code: "FACE_MISMATCH", message: "The selfie does not match the photo on the document." },
  ],
};
const noReasonAttempt = { ...rejectedAttempt, reasons: [] };

const isUuid = (value) => typeof value === "string" && uuidV4.test(value);

// POST /api/producers: creates the profile of a session without one ("new-producer"); the
// "...-failure" scenario fails the first time.
function createProfile(scenario, body) {
  const state = onboardingOf(scenario.session);
  if (!scenario.newProducer) {
    return [409, { code: "producer_already_exists", message: "" }];
  }
  state.createCalls += 1;
  if (scenario.createFails && state.createCalls === 1) {
    return unavailable;
  }
  const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
  if (displayName === "" || displayName.length > 120) {
    return [400, { code: "invalid_producer_profile", message: "" }];
  }
  state.displayName = displayName;
  return [201, createdProducer(state)];
}

const signing = [200, { status: "signing", hashToSign: activationHash }];
const accountActive = [200, { status: "active", transactionHash: activationHash }];
const staleSignature = [409, { code: "activation_signature_stale", message: "" }];

// The receiving account of an existing producer whose scenario follows a plan (SPEC-015 R3, R6):
// "failed" waits for "Tentar de novo" to prepare and sign it again; "flaky" answers 503 three times
// before it can be prepared; "submitted" stays confirming on the network; "wallet" fails the
// registration of BlindPay's wallet once.
function plannedActivation(plan, state, signature) {
  if (plan === "submitted") {
    return [200, { status: "submitted", transactionHash: activationHash }];
  }
  if (plan === "wallet") {
    state.walletCalls = (state.walletCalls ?? 0) + 1;
    if (state.walletCalls === 1) {
      return [502, { code: "blindpay_wallet_registration_failed", message: "" }];
    }
    state.walletRegistered = true;
    return accountActive;
  }
  if (signature === undefined) {
    state.planCalls = (state.planCalls ?? 0) + 1;
    return plan === "flaky" && state.planCalls <= 3 ? unavailable : signing;
  }
  if (signature?.hash !== activationHash) {
    return staleSignature;
  }
  state.accountReady = true;
  return accountActive;
}

// The receiving account: signed in the browser, then active. Existing producers are active.
function activate(scenario, signature) {
  const state = onboardingOf(scenario.session);
  if (scenario.account !== undefined && !state.accountReady) {
    return plannedActivation(scenario.account, state, signature);
  }
  if (!scenario.newProducer || state.stellar === "active") {
    state.stellar = "active";
    return [200, { status: "active", transactionHash: activationHash }];
  }
  if (signature === undefined) {
    state.stellar = "signing";
    return [200, { status: "signing", hashToSign: activationHash }];
  }
  if (signature?.hash !== activationHash) {
    return [409, { code: "activation_signature_stale", message: "" }];
  }
  state.stellar = "active";
  return [200, { status: "active", transactionHash: activationHash }];
}

// POST .../files: one file to BlindPay. The test chooses the outcome by the file's name.
function uploadFile(raw, key) {
  if (!isUuid(key)) {
    return [400, { code: "invalid_idempotency_key", message: "" }];
  }
  const name = /filename="([^"]*)"/.exec(raw)?.[1] ?? "";
  if (name.includes("recusado")) {
    return [422, { code: "document_upload_failed", message: "" }];
  }
  if (name.includes("falha")) {
    return [503, { code: "compliance_provider_unavailable", message: "" }];
  }
  return [200, { fileUrl: `https://files.blindpay.e2e/${randomUUID()}` }];
}

// What the API requires of a Brazilian (SPEC-015 15E).
const brazilianFields = [
  "idDocNumber",
  "nationality",
  "accountPurpose",
  "occupation",
  "estimatedAnnualRevenue",
  "expectedMonthlyVolume",
  "sourceOfFundsDocType",
  "sourceOfWealth",
  "proofOfAddressDocType",
  "proofOfAddressDocFile",
];

// POST .../customer: "Enviar para verificação". The scenario chooses the outcome; "...-failure"
// fails once and takes the repeat only with the same Idempotency-Key.
function createCustomer(scenario, body, key) {
  const state = onboardingOf(scenario.session);
  if (!isUuid(key)) {
    return [400, { code: "invalid_idempotency_key", message: "" }];
  }
  if (body?.type !== "individual" || body?.kycType !== "standard" || !body?.tosId) {
    return [400, { code: "invalid_onboarding_input", message: "" }];
  }
  if (brazilianFields.some((field) => !body[field])) {
    return [400, { code: "invalid_onboarding_input", message: "" }];
  }
  state.customerKeys.push(key);
  if (scenario.submit === "busy") {
    return [409, { code: "customer_attempt_already_active", message: "" }];
  }
  if (scenario.submit === "refused") {
    return [422, { code: "customer_creation_failed", message: "" }];
  }
  if (scenario.submit === "failure") {
    if (state.customerKeys.length === 1) {
      return [503, { code: "compliance_provider_unavailable", message: "" }];
    }
    if (key !== state.customerKeys[0]) {
      return [422, { code: "customer_attempt_failed", message: "" }];
    }
  }
  state.kyc = "verifying";
  return [201, { id: randomUUID(), customerId: "re_e2e", type: "individual", status: "verifying" }];
}

// --- The door of an event (SPEC-009 §6): 120 tickets, 38 of them already in; ticket n is AX-000n and its
// QR code carries n. Each session keeps its own entries.
const doorEvents = {
  tonight: producerEvent({
    id: "d0000000-0000-4000-8000-000000000001",
    name: "Festival de Inverno",
    venueName: "Casa Fluida",
    city: cities.saoPaulo,
    coverUrl: coverUrl("inverno"),
    startsAt: "2026-10-13T00:00:00.000Z",
    capacity: 300,
    soldTickets: 120,
  }),
  jazz: producerEvent({
    id: "d0000000-0000-4000-8000-000000000002",
    name: "Noite de Jazz",
    venueName: "Blue Note",
    city: cities.rio,
    coverUrl: coverUrl("jazz"),
    startsAt: "2026-10-13T01:00:00.000Z",
    capacity: 200,
    soldTickets: 120,
  }),
  tomorrow: producerEvent({
    id: "d0000000-0000-4000-8000-000000000003",
    name: "Festival de Inverno",
    venueName: "Casa Fluida",
    city: cities.saoPaulo,
    coverUrl: coverUrl("inverno"),
    startsAt: "2026-10-14T00:00:00.000Z",
    capacity: 300,
    soldTickets: 120,
  }),
  over: producerEvent({
    id: "d0000000-0000-4000-8000-000000000004",
    name: "Festival de Inverno",
    venueName: "Casa Fluida",
    city: cities.saoPaulo,
    coverUrl: coverUrl("inverno"),
    startsAt: "2026-10-11T00:00:00.000Z",
    endsAt: "2026-10-11T04:00:00.000Z",
    capacity: 300,
    soldTickets: 120,
  }),
};
const doorSold = 120;
const typeOfTicket = (n) => (n % 4 === 0 ? "Camarote" : "Pista");
const codeOfTicket = (n) => `AX-${String(n).padStart(4, "0")}`;
// Tickets 50 to 69 have a holder, and from 60 their event asks for the CPF (SPEC-019 T7).
const holderOfTicket = (n) => ({
  holderName: n >= 50 && n < 70 ? "João Pedro Teixeira" : null,
  holderDocumentMasked: n >= 60 && n < 70 ? "•••.982.247-••" : null,
});
const doorStores = new Map();

function doorStore(session, event) {
  const key = `${session} ${event.id}`;
  if (!doorStores.has(key)) {
    const inside = { [doorEvents.tomorrow.id]: 0, [doorEvents.over.id]: 111 }[event.id] ?? 38;
    const last = Date.parse(event.startsAt) + (event === doorEvents.over ? 198 : 41) * 60_000;
    // Ticket n went in half a minute after the one before it.
    const entries = Array.from({ length: inside }, (_, index) => ({
      n: index + 1,
      attemptId: null,
      checkedInAt: new Date(last - (inside - index - 1) * 30_000).toISOString(),
    }));
    doorStores.set(key, { entries, nextAt: last + 60_000 });
  }
  return doorStores.get(key);
}

function doorEntry(store) {
  const ofType = (name, list) => list.filter((n) => typeOfTicket(n) === name).length;
  const all = Array.from({ length: doorSold }, (_, index) => index + 1);
  const inside = store.entries.map(({ n }) => n);
  return {
    sold: doorSold,
    entered: inside.length,
    ticketTypes: ["Pista", "Camarote"].map((name) => ({
      id: name,
      name,
      sold: ofType(name, all),
      entered: ofType(name, inside),
    })),
    firstEntryAt: store.entries[0]?.checkedInAt ?? null,
    lastEntryAt: store.entries.at(-1)?.checkedInAt ?? null,
    recent: store.entries
      .slice(-20)
      .reverse()
      .map(({ n, checkedInAt }) => ({
        code: codeOfTicket(n),
        ticketType: typeOfTicket(n),
        holderName: holderOfTicket(n).holderName,
        checkedInAt,
      })),
  };
}

function doorCheckIn(store, body) {
  const token = /^AT1\.0*(\d+)\.[A-Za-z0-9_-]{43}$/.exec(body?.qrToken ?? "");
  const n = Number(token?.[1] ?? /^AX-(\d+)$/.exec(body?.code ?? "")?.[1] ?? NaN);
  const ticket = { code: codeOfTicket(n), ticketType: typeOfTicket(n), ...holderOfTicket(n) };
  if (n > 400) {
    return { result: "other_event", ticket, eventName: "Noite de Jazz" };
  }
  if (!(n >= 1 && n <= doorSold)) {
    return { result: "invalid" };
  }
  const before = store.entries.find((entry) => entry.n === n);
  if (before !== undefined && before.attemptId !== body.attemptId) {
    return { result: "already_used", ticket, checkedInAt: before.checkedInAt };
  }
  const entry = before ?? {
    n,
    attemptId: body.attemptId,
    checkedInAt: new Date(store.nextAt).toISOString(),
  };
  if (before === undefined) {
    store.entries.push(entry);
  }
  return {
    result: "admitted",
    ticket,
    checkedInAt: entry.checkedInAt,
    entered: store.entries.length,
  };
}

/** GET .../entry, GET .../entry/tickets/:code and POST .../check-ins; false for any other address. */
async function doorRoute(request, response, path) {
  const match = /^\/api\/events\/([^/]+)\/(entry|check-ins|entry\/tickets\/([^/]+))$/.exec(path);
  if (match === null) {
    return false;
  }
  const scenario = producerScenario(request.headers.authorization);
  const event = Object.values(doorEvents).find(({ id }) => id === match[1]);
  if (scenario === undefined || event === undefined) {
    send(response, scenario === undefined ? 401 : 404, { code: "event_not_found", message: "" });
    return true;
  }
  const store = doorStore(scenario.session, event);
  if (match[2] === "entry") {
    send(response, 200, doorEntry(store));
  } else if (match[2] === "check-ins") {
    send(response, 200, doorCheckIn(store, await readBody(request)));
  } else {
    const n = Number(/^AX-(\d+)$/.exec(decodeURIComponent(match[3]))?.[1] ?? NaN);
    const entry = store.entries.find((one) => one.n === n);
    if (n >= 1 && n <= doorSold) {
      send(response, 200, {
        code: codeOfTicket(n),
        ticketType: typeOfTicket(n),
        ...holderOfTicket(n),
        holderEmailMasked: "mar•••@gmail.com",
        checkedInAt: entry?.checkedInAt ?? null,
      });
    } else {
      send(response, 404, { code: "ticket_not_found", message: "" });
    }
  }
  return true;
}

// --- The participants of an event (SPEC-012 §5): the 120 tickets of the door, with who uses each. The last
// one was sold before the holders existed, and the one before it is still being issued.
const participantNames =
  "Alice Bandeira|Ana Beatriz Rocha|André Guerra|Beatriz Sampaio|Bruno Azevedo|Caio Nogueira|Camila Brandão|Cecília Neves|Clara Menezes|Daniel Peixoto|Davi Falcão|Diego Farias|Elisa Monteiro|Érica Santana|Felipe Barros|Fernanda Lacerda|Gabriela Torres|Gustavo Rangel|Heitor Duarte|Helena Prado|Igor Pacheco|Íris Valadares|Isadora Campos|João Pedro Teixeira|Júlia Pimentel|Leandro Castro|Lívia Fontes|Lucas Fagundes|Luísa Tavares|Manuela Freitas".split(
    "|",
  );
const flat = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function participantsOf(event, entries) {
  const people = Array.from({ length: event.soldTickets }, (_, index) => {
    const n = index + 1;
    const known = participantNames[index % participantNames.length];
    const other = participantNames[(index * 7 + 3) % participantNames.length];
    const name =
      n === doorSold
        ? null
        : index < participantNames.length
          ? known
          : `${known.split(" ")[0]} ${other.split(" ").at(-1)}`;
    const [first, ...rest] = flat(name ?? "comprador antigo").split(" ");
    return {
      ticketId: `t-${n}`,
      code: n === doorSold - 1 ? null : codeOfTicket(n),
      ticketType: typeOfTicket(n),
      holderName: name,
      email: `${first}.${rest.at(-1)}@example.com`,
      documentMasked: name === null || event !== doorEvents.tonight ? null : "•••.595.411-••",
      purchasedAt: new Date(Date.parse(event.startsAt) - (n * 7 + 3) * 3_600_000).toISOString(),
      checkedInAt: entries.find((entry) => entry.n === n)?.checkedInAt ?? null,
    };
  });
  const key = ({ holderName, email }) => (holderName === null ? `~${email}` : flat(holderName));
  return people.sort((a, b) => (key(a) < key(b) ? -1 : 1));
}

/** POST .../participants/search and .../export; false for any other address. */
async function participantsRoute(request, response, path) {
  const match = /^\/api\/events\/([^/]+)\/participants\/(search|export)$/.exec(path);
  if (match === null) {
    return false;
  }
  const scenario = producerScenario(request.headers.authorization);
  // A scenario whose events change along the test keeps them elsewhere, and has no list here.
  const event = scenario?.events?.(1)[1].find(({ id }) => id === match[1]);
  if (event === undefined) {
    send(response, scenario === undefined ? 401 : 404, { code: "event_not_found", message: "" });
    return true;
  }
  const { query = "", entry, ticketTypeId, cursor, limit = 50 } = (await readBody(request)) ?? {};
  const down = `${scenario.session} ${match[2]}`;
  if (scenario.participantsDown === match[2] && !participantsFailed.has(down)) {
    participantsFailed.add(down);
    send(response, 503, { code: "unavailable", message: "" });
    return true;
  }
  const people = participantsOf(event, doorStore(scenario.session, event).entries);
  const words = flat(query).split(/\s+/);
  const matching = people.filter(
    ({ holderName, email, code, ticketType }) =>
      words.every((word) => flat(`${holderName ?? ""} ${email} ${code ?? ""}`).includes(word)) &&
      (ticketTypeId === undefined || ticketTypeId === ticketType),
  );
  const listed = matching.filter(
    ({ checkedInAt }) => entry === undefined || (entry === "entered") === (checkedInAt !== null),
  );
  if (match[2] === "export") {
    response.writeHead(200, { "Content-Type": "text/csv; charset=utf-8" });
    response.end(
      `\uFEFFNome;E-mail\r\n${listed.map(({ holderName, email }) => `${holderName ?? ""};${email}\r\n`).join("")}`,
    );
    return true;
  }
  const start = cursor === undefined ? 0 : Number(cursor);
  const door = { [doorEvents.tonight.id]: "open", [doorEvents.over.id]: "closed" }[event.id];
  send(response, 200, {
    door: event.status === "cancelled" ? null : (door ?? "not_open"),
    total: people.length,
    ticketTypes: ["Pista", "Camarote"].map((name) => ({
      id: name,
      name,
      sold: people.filter(({ ticketType }) => ticketType === name).length,
    })),
    counts: {
      all: matching.length,
      entered: matching.filter(({ checkedInAt }) => checkedInAt !== null).length,
    },
    items: listed.slice(start, start + limit),
    nextCursor: start + limit < listed.length ? String(start + limit) : null,
  });
  return true;
}
const participantsFailed = new Set();

// --- The producer's money (SPEC-011 §6), at the numbers of the Figma screens: US$ 163,24 at R$ 5,6782 and
// BlindPay's fee of 0,1% + US$ 0,10. A withdrawal moves one step at each reading. A scenario changes the
// balance, the withdrawals already made, or what happens to the next one.
const dollarRate = 5.6782;
const verifiedCpf = "52998224725";
const minute = 60_000;

const receivable = (dollarCents) => Math.round((dollarCents - 10) * dollarRate * 0.999);

function madeWithdrawal(status, receiveCents, submittedAt, change = {}) {
  const dollarCents = Math.ceil(receiveCents / (dollarRate * 0.999) + 10);
  return {
    id: randomUUID(),
    status,
    receiveCents,
    feeCents: Math.round(dollarCents * dollarRate) - receiveCents,
    dollarCents,
    rate: dollarRate,
    quoteExpiresAt: submittedAt,
    payoutCode: "po_pQ36Q4lwqan0",
    failureCode: null,
    createdAt: submittedAt,
    submittedAt,
    settledAt: ["processing", "on_hold"].includes(status) ? null : submittedAt,
    ...change,
  };
}

const oldWithdrawals = () => [
  madeWithdrawal("completed", 42_000, "2025-12-18T17:02:00.000Z"),
  madeWithdrawal("completed", 125_050, "2025-12-02T12:41:00.000Z"),
];
const justNow = () => new Date(Date.now() - minute).toISOString();

const moneyScenarios = {
  "money-new": () => ({ pixDocument: null, withdrawals: [] }),
  "money-empty": () => ({ dollarCents: 0, pixDocument: null, withdrawals: [] }),
  "money-low": () => ({ dollarCents: 550 }),
  "money-no-rate": () => ({ rate: null }),
  "money-review": () => ({ past: [madeWithdrawal("on_hold", 50_000, justNow())] }),
  "money-returned": () => ({
    past: [madeWithdrawal("refunded", 50_000, justNow(), { failureCode: "invalid_key" })],
  }),
  "money-failed": () => ({ past: [madeWithdrawal("failed", 50_000, justNow())] }),
  "money-paused": () => ({ paused: true }),
  // What happens on the way of the next withdrawal.
  "money-lost": () => ({ lostAnswer: true }),
  "money-refused": () => ({ refuses: 1 }),
  "money-stale": () => ({ stale: 1 }),
  "money-held": () => ({ ends: "on_hold" }),
  "money-bounced": () => ({ ends: "refunded" }),
  "money-quote-failure": () => ({ quoteFails: 1 }),
};
const moneyOf = new Map();

// Paused before the first sale: nothing was ever received.
const neverReceived = { dollarCents: 0, withdrawals: [], paused: true, pixDocument: null };

function producerMoney({ session, me }) {
  if (!moneyOf.has(session)) {
    const ready = me(1, session)[1].onboardingStatus === "ready";
    const { past = [], ...change } =
      moneyScenarios[session.split("~")[0]]?.() ?? (ready ? {} : neverReceived);
    moneyOf.set(session, {
      dollarCents: 16_324,
      rate: dollarRate,
      pixDocument: "•••.982.247-••",
      withdrawals: [...past, ...oldWithdrawals()],
      quoted: null,
      ends: "completed",
      ...change,
    });
  }
  return moneyOf.get(session);
}

/** One reading later: BlindPay takes it, then the Pix lands (or not). */
function movePayout(money, withdrawal) {
  if (withdrawal.status === "submitting") {
    withdrawal.status = "processing";
    withdrawal.payoutCode = "po_slZaguF3b1it";
  } else if (withdrawal.status === "processing" && withdrawal.submittedAt > "2026-01-02") {
    withdrawal.status = money.ends;
    if (money.ends !== "on_hold") {
      withdrawal.settledAt = new Date().toISOString();
    }
    if (money.ends === "refunded") {
      withdrawal.failureCode = "invalid_key";
      money.dollarCents += withdrawal.dollarCents;
    }
  }
}

function moneyAnswer(scenario, method, path, body) {
  const money = producerMoney(scenario);
  const paused = money.paused === true;
  if (path === "balance") {
    const { dollarCents, rate, pixDocument } = money;
    return [
      200,
      {
        dollarCents,
        estimatedCents: rate === null ? null : Math.round(dollarCents * rate),
        receivableCents: rate === null || dollarCents < 1_000 ? null : receivable(dollarCents),
        rate,
        minimumDollarCents: 1_000,
        pixDocument,
        withdrawals: paused ? "paused" : "available",
      },
    ];
  }
  if (path === "pix-account") {
    if (body?.document !== verifiedCpf) {
      return [409, { code: "document_mismatch", message: "" }];
    }
    money.pixDocument = "•••.982.247-••";
    return [200, { pixDocument: money.pixDocument }];
  }
  if (path === "withdrawals" && method === "GET") {
    return [200, money.withdrawals];
  }
  if (path === "withdrawals") {
    if (money.quoteFails > 0) {
      money.quoteFails -= 1;
      return [503, { code: "withdrawal_provider_unavailable", message: "" }];
    }
    const receiveCents = body?.all === true ? receivable(money.dollarCents) : body?.receiveCents;
    const quote = madeWithdrawal("quoted", receiveCents, null, {
      payoutCode: null,
      settledAt: null,
      createdAt: new Date().toISOString(),
      quoteExpiresAt: new Date(Date.now() + 5 * minute).toISOString(),
    });
    if (body?.all === true) {
      quote.dollarCents = money.dollarCents;
      quote.feeCents = Math.round(quote.dollarCents * dollarRate) - receiveCents;
    }
    if (quote.dollarCents < 1_000) {
      return [422, { code: "below_minimum", message: "", minimumDollarCents: 1_000 }];
    }
    if (quote.dollarCents > money.dollarCents) {
      return [422, { code: "insufficient_balance", message: "" }];
    }
    money.quoted = quote;
    return [201, quote];
  }

  const [, id, action] = path.split("/");
  if (action === undefined) {
    const found = [money.quoted, ...money.withdrawals].find((each) => each?.id === id);
    if (found === undefined) {
      return [404, { code: "withdrawal_not_found", message: "" }];
    }
    const seen = { ...found };
    movePayout(money, found);
    return [200, seen];
  }
  if (money.quoted?.id !== id) {
    return [404, { code: "withdrawal_not_found", message: "" }];
  }
  if (action === "authorize") {
    if (money.stale > 0) {
      money.stale -= 1;
      return [409, { code: "quote_expired", message: "" }];
    }
    return [200, { withdrawal: money.quoted, hashToSign: "ab".repeat(32) }];
  }
  if (body?.hash !== "ab".repeat(32) || !/^0x(?:e2){64}$/.test(body?.signature ?? "")) {
    return [400, { code: "invalid_signature", message: "" }];
  }
  if (money.refuses > 0) {
    money.refuses -= 1;
    return [200, { ...money.quoted, status: "not_sent", failureCode: "BLOCKCHAIN_TX_FAILED" }];
  }
  const sent = {
    ...money.quoted,
    status: "submitting",
    submittedAt: new Date().toISOString(),
  };
  money.quoted = null;
  money.dollarCents -= sent.dollarCents;
  money.withdrawals.unshift(sent);
  return money.lostAnswer ? [503, { code: "unavailable", message: "" }] : [200, sent];
}

// Each scenario answers GET /producers/me and GET /events: [status, body]. A test that needs its
// own counters adds "~<id>" to the scenario's name.
const moneyProducer = { me: () => [200, readyProducer], events: () => [200, producerEvents()] };
const producerScenarios = {
  ...Object.fromEntries(Object.keys(moneyScenarios).map((name) => [name, moneyProducer])),
  "money-paused": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, producerEvents()],
    rfi: true,
  },
  ready: {
    me: () => [200, readyProducer],
    events: () => [200, producerEvents()],
    sales: true,
  },
  "first-event": { me: () => [200, readyProducer], events: () => [200, []] },
  // Before the first sale (SPEC-015 L7): only a draft; on sale; only events that are over.
  "drafts-only": { me: () => [200, readyProducer], events: () => [200, drafts()] },
  unsold: {
    me: () => [200, readyProducer],
    events: () => [
      200,
      producerEvents()
        .filter((event) => ["festival-de-inverno", "noite-de-jazz"].includes(event.id))
        .map((event) => ({ ...event, soldTickets: 0, salesCents: 0 })),
    ],
  },
  "ended-unsold": {
    me: () => [200, readyProducer],
    events: () => [
      200,
      producerEvents()
        .filter((event) => event.id === "sunset-session")
        .map((event) => ({ ...event, soldTickets: 0, salesCents: 0 })),
    ],
  },
  "approved-rfi": {
    me: () =>
      producerWith({
        onboardingStatus: "ready",
        compliance: { status: "approved_rfi", hasOpenRfi: true },
      }),
    events: () => [200, producerEvents()],
    sales: true,
    rfi: true,
  },
  setup: { me: () => producerWith(pending(null)), events: () => [200, drafts()] },
  // The Recebimento's submission answered 409, 422, or 503 once (SPEC-015 §6).
  "setup-busy": {
    me: () => producerWith(pending(null)),
    events: () => [200, drafts()],
    submit: "busy",
  },
  "setup-refused": {
    me: () => producerWith(pending(null)),
    events: () => [200, drafts()],
    submit: "refused",
  },
  "setup-failure": {
    me: () => producerWith(pending(null)),
    events: () => [200, drafts()],
    submit: "failure",
  },
  // BlindPay's terms could not be opened the first time.
  "setup-terms-failure": {
    me: () => producerWith(pending(null)),
    events: () => [200, drafts()],
    tosFails: true,
  },
  // No profile until Criar perfil creates it; "-failure" fails the first creation.
  "new-producer": {
    me: (count, session) => {
      const state = onboardingOf(session);
      return state.displayName === null ? noProducer : [200, createdProducer(state)];
    },
    events: () => [200, []],
    newProducer: true,
  },
  "new-producer-failure": {
    me: (count, session) => {
      const state = onboardingOf(session);
      return state.displayName === null ? noProducer : [200, createdProducer(state)];
    },
    events: () => [200, []],
    newProducer: true,
    createFails: true,
  },
  verifying: { me: () => producerWith(pending("verifying")), events: () => [200, drafts()] },
  rfi: {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, producerEvents()],
    sales: true,
    rfi: true,
  },
  rejected: {
    me: () => producerWith(pending("rejected")),
    events: () => [200, drafts()],
    attempt: rejectedAttempt,
  },
  // The refused attempt could not be read again: the new one starts empty.
  "rejected-draft-failure": {
    me: () => producerWith(pending("rejected")),
    events: () => [200, drafts()],
    attempt: "unavailable",
  },
  releasing: {
    me: () =>
      producerWith({
        onboardingStatus: "wallet_registration_pending",
        compliance: { status: "approved", hasOpenRfi: false },
      }),
    events: () => [200, drafts()],
  },
  // --- The results of the Recebimento (SPEC-015 15C, §6).
  // Refused with two reasons, with none, and with the reasons failing to load once.
  "rejected-reasons": {
    me: () => producerWith(pending("rejected")),
    events: () => [200, drafts()],
    attempt: severalReasonsAttempt,
  },
  "rejected-no-reason": {
    me: () => producerWith(pending("rejected")),
    events: () => [200, drafts()],
    attempt: noReasonAttempt,
  },
  "rejected-reason-failure-once": {
    me: () => producerWith(pending("rejected")),
    events: () => [200, drafts()],
    attempt: "unavailable-once",
  },
  // The configuration with the receiving account failed (Conta com erro, R3), and in analysis;
  // both until "Tentar de novo" signs it again.
  "setup-account-failed": {
    me: (count, session) => {
      const ready = onboardingOf(session).accountReady === true;
      return producerWith({
        ...pending(null),
        onboardingStatus: ready ? "compliance_pending" : "stellar_pending",
        stellar: { status: ready ? "active" : "failed" },
      });
    },
    events: () => [200, drafts()],
    account: "failed",
  },
  "verifying-account-failed": {
    me: (count, session) => {
      const ready = onboardingOf(session).accountReady === true;
      return producerWith({
        ...pending("verifying"),
        onboardingStatus: ready ? "compliance_pending" : "stellar_pending",
        stellar: { status: ready ? "active" : "failed" },
      });
    },
    events: () => [200, drafts()],
    account: "failed",
  },
  // In analysis, the account's preparation fails three times in a row (R6), then works.
  "account-stopped": {
    me: (count, session) => {
      const ready = onboardingOf(session).accountReady === true;
      return producerWith({
        ...pending("verifying"),
        onboardingStatus: ready ? "compliance_pending" : "stellar_pending",
        stellar: { status: ready ? "active" : "pending" },
      });
    },
    events: () => [200, drafts()],
    account: "flaky",
  },
  // Approved, the receiving account still confirming on the network.
  "account-on-way": {
    me: () =>
      producerWith({
        onboardingStatus: "stellar_pending",
        compliance: { status: "approved", hasOpenRfi: false },
        stellar: { status: "submitted" },
      }),
    events: () => [200, drafts()],
    account: "submitted",
  },
  // Approved, BlindPay's wallet refused once (Liberando · Falha), then ready.
  "releasing-failure": {
    me: (count, session) =>
      onboardingOf(session).walletRegistered
        ? [200, readyProducer]
        : producerWith({
            onboardingStatus: "wallet_registration_pending",
            compliance: { status: "approved", hasOpenRfi: false },
          }),
    events: () => [200, drafts()],
    account: "wallet",
  },
  // The request for information: failing to load once; answered and past its deadline; the
  // answer failing once, refused for a field once, or arriving after the request closed.
  "rfi-load-failure": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, drafts()],
    rfi: true,
    rfiLoad: "failure-once",
  },
  "rfi-submitted": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, drafts()],
    rfi: true,
    rfiStatus: "submitted",
  },
  "rfi-expired": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, drafts()],
    rfi: true,
    rfiStatus: "expired",
  },
  "rfi-submit-failure": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, drafts()],
    rfi: true,
    rfiSubmit: "failure",
  },
  "rfi-field-error": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, drafts()],
    rfi: true,
    rfiSubmit: "field-error",
  },
  "rfi-gone": {
    me: () => producerWith(pending("compliance_request", true)),
    events: () => [200, drafts()],
    rfi: true,
    rfiSubmit: "gone",
  },
  // --- Entrada (SPEC-009 §8): the tests set the browser's clock to 21h42 of October 12, 2026.
  "door-open": { me: () => [200, readyProducer], events: () => [200, [doorEvents.tonight]] },
  "door-two": {
    me: () => [200, readyProducer],
    events: () => [200, [doorEvents.jazz, doorEvents.tonight]],
  },
  "door-before": { me: () => [200, readyProducer], events: () => [200, [doorEvents.tomorrow]] },
  "door-after": { me: () => [200, readyProducer], events: () => [200, [doorEvents.over]] },
  "door-none": { me: () => [200, readyProducer], events: () => [200, []] },
  // --- Participantes (SPEC-012 §6)
  "list-empty": {
    me: () => [200, readyProducer],
    events: () => [200, [{ ...doorEvents.tomorrow, soldTickets: 0 }]],
  },
  "list-cancelled": {
    me: () => [200, readyProducer],
    events: () => [200, [{ ...doorEvents.tomorrow, status: "cancelled", door: null }]],
  },
  "list-down": {
    me: () => [200, readyProducer],
    events: () => [200, [doorEvents.tonight]],
    participantsDown: "search",
  },
  "file-down": {
    me: () => [200, readyProducer],
    events: () => [200, [doorEvents.tonight]],
    participantsDown: "export",
  },
  "no-producer": { me: () => noProducer, events: () => noProducer },
  failure: { me: () => unavailable, events: () => unavailable },
  // The first load fails; "Tentar de novo" works.
  "failure-once": {
    me: (count) => (count === 1 ? unavailable : [200, readyProducer]),
    events: () => [200, producerEvents()],
  },
  // --- The event (SPEC-015 15D): the session's own events, the example ones included (see
  // eventFixtures), with the producer in each state of the verification's requirement (E6).
  events: { me: () => [200, readyProducer], ownEvents: true },
  "events-verifying": { me: () => producerWith(pending("verifying")), ownEvents: true },
  "events-rfi": { me: () => producerWith(pending("compliance_request", true)), ownEvents: true },
  "events-rejected": { me: () => producerWith(pending("rejected")), ownEvents: true },
  "events-releasing": {
    me: () =>
      producerWith({
        onboardingStatus: "wallet_registration_pending",
        compliance: { status: "approved", hasOpenRfi: false },
      }),
    ownEvents: true,
  },
  "events-setup": { me: () => producerWith(pending(null)), ownEvents: true },
  "events-account-failed": {
    me: () =>
      producerWith({
        ...pending("verifying"),
        onboardingStatus: "stellar_pending",
        stellar: { status: "failed" },
      }),
    ownEvents: true,
  },
  // Ready on the first read; the publication then finds the producer no longer ready (409).
  "events-not-ready": {
    me: (count) => (count === 1 ? [200, readyProducer] : producerWith(pending("verifying"))),
    ownEvents: true,
    publishNotReady: true,
  },
};

function producerScenario(authorization) {
  const prefix = `Bearer ${token}:`;
  if (!authorization?.startsWith(prefix)) {
    return undefined;
  }
  const session = authorization.slice(prefix.length);
  const scenario = producerScenarios[session.split("~")[0]];
  return scenario === undefined ? undefined : { ...scenario, session };
}

function readRaw(request) {
  return new Promise((resolve) => {
    let raw = "";
    request.setEncoding("latin1");
    request.on("data", (chunk) => (raw += chunk));
    request.on("end", () => resolve(raw));
  });
}

async function readBody(request) {
  const raw = await readRaw(request);
  try {
    return raw === "" ? null : JSON.parse(Buffer.from(raw, "latin1").toString("utf8"));
  } catch {
    return null;
  }
}

// GET .../rfi: the open request, as BlindPay keeps it. Answered, BlindPay no longer finds it (the
// API answers null); closed for an answer that came late, it is past its deadline.
function readRfi(scenario) {
  const state = onboardingOf(scenario.session);
  state.rfiReads = (state.rfiReads ?? 0) + 1;
  if (scenario.rfiLoad === "failure-once" && state.rfiReads === 1) {
    return unavailable;
  }
  if (scenario.rfi !== true || state.rfiAnswered) {
    return [200, null];
  }
  if (state.rfiGone) {
    return [200, { ...openRfi, status: "expired" }];
  }
  return [200, { ...openRfi, status: scenario.rfiStatus ?? "pending" }];
}

// The API's checks of an answer (SPEC-003 §8): only the request's keys, the required ones, a
// value of the list, the formats. The key at fault, "" when it is the body, null when it is fine.
function rfiProblem(body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "";
  }
  const fields = rfiSections.flatMap((section) => section.fields);
  if (Object.keys(body).some((key) => !fields.some((field) => field.key === key))) {
    return "";
  }
  for (const field of fields) {
    const value = body[field.key];
    if (value === undefined) {
      if (field.required) {
        return field.key;
      }
      continue;
    }
    if (
      typeof value !== "string" ||
      value === "" ||
      (field.items !== undefined && !field.items.some((item) => item.value === value)) ||
      (field.regex !== undefined && !new RegExp(field.regex).test(value))
    ) {
      return field.key;
    }
  }
  return null;
}

// POST .../rfi: the single answer. The scenario chooses the outcome: "failure" fails once and takes
// the repeat only with the same Idempotency-Key; "field-error" refuses a field once; "gone" finds
// the request closed.
function answerRfi(scenario, body, key) {
  const state = onboardingOf(scenario.session);
  if (!isUuid(key)) {
    return [400, { code: "invalid_idempotency_key", message: "" }];
  }
  const open = scenario.rfi === true && (scenario.rfiStatus ?? "pending") === "pending";
  if (!open || state.rfiAnswered || state.rfiGone || scenario.rfiSubmit === "gone") {
    state.rfiGone = scenario.rfiSubmit === "gone" || state.rfiGone;
    return [404, { code: "rfi_not_found", message: "" }];
  }
  const problem = rfiProblem(body);
  if (problem !== null) {
    return [
      400,
      { code: "invalid_rfi_response", message: "", ...(problem === "" ? {} : { field: problem }) },
    ];
  }
  state.rfiKeys = [...(state.rfiKeys ?? []), key];
  if (scenario.rfiSubmit === "failure") {
    if (state.rfiKeys.length === 1) {
      return unavailable;
    }
    if (key !== state.rfiKeys[0]) {
      return [422, { code: "rfi_submission_failed", message: "" }];
    }
  }
  if (scenario.rfiSubmit === "field-error" && state.rfiKeys.length === 1) {
    return [
      400,
      { code: "invalid_rfi_response", message: "", field: "source_of_funds_description" },
    ];
  }
  state.rfiAnswered = true;
  return [201, null];
}

// The onboarding's routes (SPEC-003 §8) for a producer scenario; false when the URL is another.
async function onboardingRoute(request, response, path) {
  const routes = [
    "/api/producers",
    "/api/producers/onboarding/tos",
    "/api/producers/onboarding/files",
    "/api/producers/onboarding/customer",
    "/api/producers/onboarding/stellar/activate",
    "/api/producers/onboarding/stellar/activate/signature",
  ];
  if (!routes.includes(path) || (path === "/api/producers" && request.method !== "POST")) {
    return false;
  }
  const scenario = producerScenario(request.headers.authorization);
  if (scenario === undefined) {
    send(response, 401, { code: "invalid_auth_token", message: "" });
    return true;
  }
  const key = request.headers["idempotency-key"];
  if (path === "/api/producers/onboarding/files") {
    send(response, ...uploadFile(await readRaw(request), key));
    return true;
  }
  const body = await readBody(request);
  if (path === "/api/producers") {
    send(response, ...createProfile(scenario, body));
  } else if (path === "/api/producers/onboarding/tos") {
    const state = onboardingOf(scenario.session);
    state.tosCalls = (state.tosCalls ?? 0) + 1;
    if (scenario.tosFails && state.tosCalls === 1) {
      send(response, 503, { code: "compliance_provider_unavailable", message: "" });
    } else {
      // BlindPay's page, which the test answers; it comes back to `redirectUrl`.
      const redirect = encodeURIComponent(String(body?.redirectUrl ?? ""));
      send(response, 200, { url: `https://blindpay.e2e/terms?redirect=${redirect}` });
    }
  } else if (path === "/api/producers/onboarding/customer") {
    if (request.method === "GET") {
      if (scenario.attempt === undefined) {
        send(response, 404, { code: "blindpay_customer_not_found", message: "" });
      } else if (scenario.attempt === "unavailable") {
        send(response, 503, { code: "compliance_provider_unavailable", message: "" });
      } else if (scenario.attempt === "unavailable-once") {
        const state = onboardingOf(scenario.session);
        state.attemptReads = (state.attemptReads ?? 0) + 1;
        if (state.attemptReads === 1) {
          send(response, 503, { code: "compliance_provider_unavailable", message: "" });
        } else {
          send(response, 200, rejectedAttempt);
        }
      } else {
        send(response, 200, scenario.attempt);
      }
    } else {
      send(response, ...createCustomer(scenario, body, key));
    }
  } else if (path === "/api/producers/onboarding/stellar/activate") {
    send(response, ...activate(scenario, undefined));
  } else {
    send(response, ...activate(scenario, body ?? null));
  }
  return true;
}

// --- The producer's events (SPEC-004 §8, SPEC-015 §6 and §8): each session keeps its own events,
// the ones it created and the examples it opened (copied on first use, so tests side by side never
// share a state). The rules are the API's (apps/api/src/events/events.service.ts).
const minPriceCents = 6000;
const eventCategoriesList = [
  "shows",
  "parties",
  "theater",
  "standup",
  "sports",
  "festivals",
  "kids",
  "courses",
  "food",
];

// The IBGE base, as GET /api/cities searches it: by the start of the name or of a word.
const cityBase = [
  { code: 3106200, name: "Belo Horizonte", uf: "MG" },
  { code: 3509502, name: "Campinas", uf: "SP" },
  { code: 2202208, name: "Campinas do Piauí", uf: "PI" },
  { code: 4303905, name: "Campinas do Sul", uf: "RS" },
  { code: 4106902, name: "Curitiba", uf: "PR" },
  { code: 2611606, name: "Recife", uf: "PE" },
  { code: 3304557, name: "Rio de Janeiro", uf: "RJ" },
  { code: 2927408, name: "Salvador", uf: "BA" },
  { code: 3549904, name: "São José dos Campos", uf: "SP" },
  { code: 3550308, name: "São Paulo", uf: "SP" },
];

const searchName = (value) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

function searchCities(query) {
  const term = searchName(query ?? "");
  if (term.length < 2) {
    return [400, { code: "invalid_city_query", message: "", fields: ["query"] }];
  }
  const found = cityBase.filter((city) =>
    searchName(city.name)
      .split(" ")
      .some((_, index, words) => words.slice(index).join(" ").startsWith(term)),
  );
  return [200, found.slice(0, 10)];
}

const slugify = (name) =>
  searchName(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "evento";

// The example events of the Figma screens, at fixed ids (Evento · Rascunho 591:12579, Publicar
// bloqueado 595:13914, Publicado 592:12678): a complete draft, the same draft without its cover,
// and the published one with its sales.
const fixtureIds = {
  draft: "e5000000-0000-4000-8000-000000000001",
  noCover: "e5000000-0000-4000-8000-000000000002",
  published: "e5000000-0000-4000-8000-000000000003",
};

function exampleEvent(id, fields) {
  const startsAt = ahead("2026-10-13T00:00:00.000Z");
  const createdAt = new Date(Date.now() - 20 * day).toISOString();
  return {
    id,
    slug: "festival-de-inverno",
    name: "Festival de Inverno",
    description: base.description,
    category: "festivals",
    coverUrl: coverUrl("inverno"),
    coverKey: null,
    venueName: "Casa Fluida",
    city: cities.saoPaulo,
    address: "Rua Augusta, 1200",
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + 5 * 60 * 60 * 1000).toISOString(),
    capacity: 300,
    refundPolicy: base.refundPolicy,
    status: "draft",
    publishedAt: null,
    cancelledAt: null,
    createdAt,
    updatedAt: createdAt,
    soldTickets: 0,
    salesCents: 0,
    ticketTypes: [
      {
        id: randomUUID(),
        name: "Pista",
        description: "Acesso à pista e ao bar.",
        priceCents: 12000,
        quantity: 120,
        committed: 0,
      },
      {
        id: randomUUID(),
        name: "Camarote",
        description: "Área reservada com vista para o palco.",
        priceCents: 24000,
        quantity: 30,
        committed: 0,
      },
    ],
    ...fields,
  };
}

function eventFixture(id) {
  if (id === fixtureIds.draft) {
    return exampleEvent(id, {});
  }
  if (id === fixtureIds.noCover) {
    return exampleEvent(id, { coverUrl: null });
  }
  if (id === fixtureIds.published) {
    const published = exampleEvent(id, {
      status: "published",
      publishedAt: new Date(Date.now() - 10 * day).toISOString(),
      soldTickets: 120,
      salesCents: 2_640_000,
    });
    published.ticketTypes[0].committed = 100;
    return published;
  }
  return undefined;
}

const eventStores = new Map();

function eventStore(session) {
  let store = eventStores.get(session);
  if (store === undefined) {
    store = new Map();
    eventStores.set(session, store);
  }
  return store;
}

/** The session's event, the examples copied into it on first use. */
function findEvent(session, id) {
  const store = eventStore(session);
  if (!store.has(id)) {
    const fixture = eventFixture(id);
    if (fixture !== undefined) {
      store.set(id, fixture);
    }
  }
  return store.get(id);
}

function summaryView(record) {
  const view = { ...record };
  delete view.ticketTypes;
  delete view.coverKey;
  delete view.soldTickets;
  delete view.salesCents;
  delete view.requiresHolderDocument;
  return { ...view, door: doorOf(record) };
}

const typeView = ({ id, name, description, priceCents, quantity }) => ({
  id,
  name,
  description,
  priceCents,
  quantity,
});

const eventView = (record) => ({
  ...summaryView(record),
  ticketTypes: record.ticketTypes.map(typeView),
  ticketMinPriceCents: minPriceCents,
  requiresHolderDocument: record.requiresHolderDocument === true,
});

/** GET /api/events of a scenario with its own events: the examples and the ones it created. */
function ownEventList(session) {
  for (const id of Object.values(fixtureIds)) {
    findEvent(session, id);
  }
  return [...eventStore(session).values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((record) => ({
      ...summaryView(record),
      soldTickets: record.soldTickets,
      salesCents: record.salesCents,
    }));
}

const invalid = (code, fields) => [400, { code, message: "", fields }];
const unprocessable = (code, extra = {}) => [422, { code, message: "", ...extra }];
const isText = (value, max) =>
  typeof value === "string" && value.trim().length >= 1 && value.trim().length <= max;
const isCount = (value) => Number.isInteger(value) && value >= 1 && value <= 2_147_483_647;
const isInstant = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value);
const seatsOf = (record) => record.ticketTypes.reduce((total, type) => total + type.quantity, 0);

const eventTexts = {
  name: 120,
  description: 5000,
  venueName: 120,
  address: 200,
  refundPolicy: 2000,
};

/** The body's fields the API refuses (zod), or null when it is fine. */
function eventFieldsProblem(body, creating) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return [""];
  }
  const allowed = [
    ...Object.keys(eventTexts),
    "category",
    "cityCode",
    "startsAt",
    "endsAt",
    "capacity",
    ...(creating ? [] : ["requiresHolderDocument"]),
  ];
  const fields = Object.keys(body).filter((key) => !allowed.includes(key));
  for (const [key, max] of Object.entries(eventTexts)) {
    const value = body[key];
    const clearable = !creating && key !== "name" && value === null;
    if (value !== undefined && !clearable && !isText(value, max)) {
      fields.push(key);
    }
  }
  if (body.category !== undefined && !eventCategoriesList.includes(body.category)) {
    fields.push("category");
  }
  if (
    body.requiresHolderDocument !== undefined &&
    typeof body.requiresHolderDocument !== "boolean"
  ) {
    fields.push("requiresHolderDocument");
  }
  if (body.cityCode !== undefined && !Number.isInteger(body.cityCode)) {
    fields.push("cityCode");
  }
  if (body.startsAt !== undefined && !isInstant(body.startsAt)) {
    fields.push("startsAt");
  }
  if (
    body.endsAt !== undefined &&
    !(body.endsAt === null && !creating) &&
    !isInstant(body.endsAt)
  ) {
    fields.push("endsAt");
  }
  if (body.capacity !== undefined && !isCount(body.capacity)) {
    fields.push("capacity");
  }
  if (creating) {
    for (const key of ["name", "startsAt", "capacity"]) {
      if (body[key] === undefined) {
        fields.push(key);
      }
    }
  } else if (Object.keys(body).length === 0) {
    fields.push("");
  }
  return fields.length === 0 ? null : [...new Set(fields)];
}

const trimmed = (value) => (typeof value === "string" ? value.trim() : value);

function createEvent(session, body) {
  const fields = eventFieldsProblem(body, true);
  if (fields !== null) {
    return invalid("invalid_event", fields);
  }
  if (Date.parse(body.startsAt) <= Date.now()) {
    return unprocessable("event_starts_in_past");
  }
  if (body.endsAt !== undefined && Date.parse(body.endsAt) <= Date.parse(body.startsAt)) {
    return unprocessable("event_ends_before_start");
  }
  const city = body.cityCode === undefined ? null : cityBase.find((c) => c.code === body.cityCode);
  if (city === undefined) {
    return invalid("invalid_event", ["cityCode"]);
  }
  const now = new Date().toISOString();
  const record = {
    id: randomUUID(),
    slug: slugify(body.name),
    name: body.name.trim(),
    description: trimmed(body.description) ?? null,
    category: body.category ?? null,
    coverUrl: null,
    coverKey: null,
    venueName: trimmed(body.venueName) ?? null,
    city,
    address: trimmed(body.address) ?? null,
    startsAt: new Date(body.startsAt).toISOString(),
    endsAt: body.endsAt === undefined ? null : new Date(body.endsAt).toISOString(),
    capacity: body.capacity,
    refundPolicy: trimmed(body.refundPolicy) ?? null,
    status: "draft",
    publishedAt: null,
    cancelledAt: null,
    createdAt: now,
    updatedAt: now,
    soldTickets: 0,
    salesCents: 0,
    ticketTypes: [],
  };
  eventStore(session).set(record.id, record);
  return [201, eventView(record)];
}

function updateEvent(record, body) {
  const fields = eventFieldsProblem(body, false);
  if (fields !== null) {
    return invalid("invalid_event", fields);
  }
  if (body.startsAt !== undefined && Date.parse(body.startsAt) <= Date.now()) {
    return unprocessable("event_starts_in_past");
  }
  const city =
    body.cityCode === undefined ? record.city : cityBase.find((c) => c.code === body.cityCode);
  if (city === undefined) {
    return invalid("invalid_event", ["cityCode"]);
  }
  if (record.status === "cancelled") {
    return [409, { code: "event_cancelled", message: "" }];
  }
  const startsAt = body.startsAt === undefined ? record.startsAt : body.startsAt;
  const endsAt = body.endsAt === undefined ? record.endsAt : body.endsAt;
  if (endsAt !== null && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return unprocessable("event_ends_before_start");
  }
  record.requiresHolderDocument = body.requiresHolderDocument ?? record.requiresHolderDocument;
  const capacity = body.capacity ?? record.capacity;
  if (record.status === "published" && seatsOf(record) > capacity) {
    return unprocessable("ticket_quantity_exceeds_capacity");
  }
  for (const key of Object.keys(eventTexts)) {
    if (body[key] !== undefined) {
      record[key] = trimmed(body[key]);
    }
  }
  if (body.name !== undefined && record.status === "draft") {
    record.slug = slugify(body.name);
  }
  if (body.category !== undefined) {
    record.category = body.category;
  }
  record.city = city;
  record.startsAt = new Date(startsAt).toISOString();
  record.endsAt = endsAt === null ? null : new Date(endsAt).toISOString();
  record.capacity = capacity;
  record.updatedAt = new Date().toISOString();
  return [200, eventView(record)];
}

function publishEvent(scenario, record) {
  if (record.status === "published") {
    return [200, eventView(record)];
  }
  if (record.status === "cancelled") {
    return [409, { code: "event_cancelled", message: "" }];
  }
  const [, producer] = scenario.me(1, scenario.session);
  if (scenario.publishNotReady || producer?.onboardingStatus !== "ready") {
    return [409, { code: "producer_not_ready", message: "" }];
  }
  const missing = [
    record.coverUrl === null ? "cover" : null,
    record.category === null ? "category" : null,
    record.city === null ? "city" : null,
  ].filter((item) => item !== null);
  if (missing.length > 0) {
    return unprocessable("event_not_publishable", { missing });
  }
  if (record.ticketTypes.length === 0) {
    return unprocessable("event_without_ticket_types");
  }
  if (Date.parse(record.startsAt) <= Date.now()) {
    return unprocessable("event_starts_in_past");
  }
  if (seatsOf(record) > record.capacity) {
    return unprocessable("ticket_quantity_exceeds_capacity");
  }
  record.status = "published";
  record.publishedAt = new Date().toISOString();
  return [200, eventView(record)];
}

function ticketTypeProblem(body, creating) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return [""];
  }
  const fields = Object.keys(body).filter(
    (key) => !["name", "description", "priceCents", "quantity"].includes(key),
  );
  if (body.name !== undefined && !isText(body.name, 80)) {
    fields.push("name");
  }
  if (
    body.description !== undefined &&
    !(body.description === null && !creating) &&
    !isText(body.description, 500)
  ) {
    fields.push("description");
  }
  for (const key of ["priceCents", "quantity"]) {
    if (body[key] !== undefined && !isCount(body[key])) {
      fields.push(key);
    }
  }
  if (creating) {
    for (const key of ["name", "priceCents", "quantity"]) {
      if (body[key] === undefined) {
        fields.push(key);
      }
    }
  } else if (Object.keys(body).length === 0) {
    fields.push("");
  }
  return fields.length === 0 ? null : [...new Set(fields)];
}

function saveTicketType(record, typeId, body) {
  const creating = typeId === undefined;
  const fields = ticketTypeProblem(body, creating);
  if (fields !== null) {
    return invalid("invalid_ticket_type", fields);
  }
  const current = creating ? undefined : record.ticketTypes.find((type) => type.id === typeId);
  if (!creating && current === undefined) {
    return [404, { code: "ticket_type_not_found", message: "" }];
  }
  if (record.status === "cancelled") {
    return [409, { code: "event_cancelled", message: "" }];
  }
  if (body.priceCents !== undefined && body.priceCents < minPriceCents) {
    return unprocessable("ticket_price_below_minimum", { minimumCents: minPriceCents });
  }
  if (body.quantity !== undefined) {
    if (current !== undefined && body.quantity < current.committed) {
      return [409, { code: "ticket_quantity_below_committed", message: "" }];
    }
    const others = seatsOf(record) - (current?.quantity ?? 0);
    if (record.status === "published" && others + body.quantity > record.capacity) {
      return unprocessable("ticket_quantity_exceeds_capacity");
    }
  }
  if (creating) {
    const type = {
      id: randomUUID(),
      name: body.name.trim(),
      description: trimmed(body.description) ?? null,
      priceCents: body.priceCents,
      quantity: body.quantity,
      committed: 0,
    };
    record.ticketTypes.push(type);
    return [201, typeView(type)];
  }
  for (const key of ["name", "description", "priceCents", "quantity"]) {
    if (body[key] !== undefined) {
      current[key] = trimmed(body[key]);
    }
  }
  return [200, typeView(current)];
}

// The bucket of the covers (R2): the presigned PUT lands here, and the public URL serves it back.
const r2Objects = new Map();
const coverTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const r2Url = (key) => `http://localhost:${port}/__r2/${key}`;

function coverUpload(record, body) {
  const extension = coverTypes[body?.contentType];
  if (extension === undefined) {
    return invalid("invalid_cover_request", ["contentType"]);
  }
  const key = `events/${record.id}/${randomUUID()}.${extension}`;
  return [
    200,
    { uploadUrl: r2Url(key), key, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() },
  ];
}

/** PUT .../cover: the key of this event, an object in the bucket of the signed type, up to 5 MB. */
function setCover(record, body) {
  const key = typeof body?.key === "string" ? body.key : "";
  const match = new RegExp(`^events/${record.id}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).exec(key);
  const stored = r2Objects.get(key);
  if (
    match === null ||
    stored === undefined ||
    coverTypes[stored.contentType] !== match[1] ||
    stored.body.length === 0 ||
    stored.body.length > 5 * 1024 * 1024
  ) {
    return unprocessable("invalid_cover");
  }
  record.coverKey = key;
  record.coverUrl = r2Url(key);
  return [200, eventView(record)];
}

/** The event's routes; false when the URL is another. */
async function eventRoute(request, response, path, query) {
  if (path.startsWith("/__r2/")) {
    const key = path.slice("/__r2/".length);
    if (request.method === "PUT") {
      const raw = await readRaw(request);
      r2Objects.set(key, {
        contentType: String(request.headers["content-type"] ?? ""),
        body: Buffer.from(raw, "latin1"),
      });
      response.writeHead(200).end();
    } else {
      const stored = r2Objects.get(key);
      if (stored === undefined) {
        response.writeHead(404).end();
      } else {
        response.writeHead(200, { "Content-Type": stored.contentType });
        response.end(stored.body);
      }
    }
    return true;
  }
  const isCities = path === "/api/cities";
  const isCreate = path === "/api/events" && request.method === "POST";
  const match =
    /^\/api\/events\/([^/]+)(\/publish|\/ticket-types(?:\/([^/]+))?|\/cover(?:\/upload-url)?)?$/.exec(
      path,
    );
  if (!isCities && !isCreate && match === null) {
    return false;
  }
  const scenario = producerScenario(request.headers.authorization);
  if (scenario === undefined) {
    send(response, 401, { code: "invalid_auth_token", message: "" });
    return true;
  }
  if (isCities) {
    send(response, ...searchCities(new URLSearchParams(query).get("query")));
    return true;
  }
  const body = request.method === "GET" ? null : await readBody(request);
  if (isCreate) {
    send(response, ...createEvent(scenario.session, body));
    return true;
  }
  // The API checks the ids are UUID v4 before reading them (ParseUUIDPipe): Nest's 400, no code.
  if (!uuidV4.test(match[1]) || (match[3] !== undefined && !uuidV4.test(match[3]))) {
    send(response, 400, { message: "Validation failed (uuid v4 is expected)", statusCode: 400 });
    return true;
  }
  const record = findEvent(scenario.session, match[1]);
  if (record === undefined) {
    send(response, 404, { code: "event_not_found", message: "" });
    return true;
  }
  const action = match[2] ?? "";
  if (action === "" && request.method === "GET") {
    send(response, 200, eventView(record));
  } else if (action === "" && request.method === "PATCH") {
    send(response, ...updateEvent(record, body));
  } else if (action === "/publish") {
    send(response, ...publishEvent(scenario, record));
  } else if (action.startsWith("/ticket-types")) {
    send(response, ...saveTicketType(record, match[3], body));
  } else if (action === "/cover/upload-url") {
    send(response, ...coverUpload(record, body));
  } else if (action === "/cover" && request.method === "PUT") {
    send(response, ...setCover(record, body));
  } else {
    send(response, 404, { code: "not_found", message: "" });
  }
  return true;
}

function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type, Idempotency-Key",
  );
  // The methods of the API's contract (SPEC-004 §8, SPEC-015 §8), and R2's presigned PUT.
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE");
  if (request.method === "OPTIONS") {
    response.writeHead(204).end();
    return;
  }
  const url = request.url ?? "";

  const { pathname, searchParams } = new URL(url, `http://localhost:${port}`);
  const listed = pathname.startsWith("/api/public/") ? listingRoute(pathname, searchParams) : null;
  if (listed !== null) {
    send(response, 200, listed);
    return;
  }

  const publicEvent = /^\/api\/public\/events\/([^/?]+)/.exec(url);
  if (publicEvent !== null) {
    const found = event(decodeURIComponent(publicEvent[1]));
    if (found === null) {
      send(response, 404, { code: "event_not_found", message: "Not found." });
    } else {
      send(response, 200, found);
    }
    return;
  }

  const control = /^\/__test\/purchases\/([^/?]+)\/(receive|pay|issue|fail|refund|timeout)$/.exec(
    url,
  );
  if (control !== null && request.method === "POST") {
    const record = purchases.get(control[1]);
    if (record === undefined) {
      send(response, 404, { code: "purchase_not_found", message: "" });
      return;
    }
    // A timeout needs a stream to end: until the page opens one, the test asks again.
    if (control[2] === "timeout" && (streams.get(record.id)?.size ?? 0) === 0) {
      send(response, 409, { code: "no_open_stream", message: "" });
      return;
    }
    advance[control[2]](record);
    send(response, 200, view(record));
    return;
  }

  const liveControl = /^\/__test\/sales\/([^/?]+)(?:\/(sell|fail|work))?$/.exec(url);
  if (liveControl !== null) {
    const live = liveSalesOf(decodeURIComponent(liveControl[1]));
    if (liveControl[2] === "sell") {
      live.sold.unshift({
        eventName: "Festival de Inverno",
        ticketTypeName: "Pista",
        quantity: 2,
        subtotalCents: 24_000,
        confirmedAt: new Date().toISOString(),
      });
    } else if (liveControl[2] !== undefined) {
      live.failing = liveControl[2] === "fail";
    }
    send(response, 200, { reads: live.reads });
    return;
  }

  const [path, query = ""] = url.split("?");
  if (path === "/api/public/selling-terms") {
    send(response, 200, {
      ticketMinPriceCents: 6_000,
      withdrawalMinDollarCents: 1_000,
      monthlyLimitCents: 5_680_000,
    });
    return;
  }
  if (path === "/api/producers/me/sales" || path === "/api/producers/me/sales/recent") {
    const scenario = producerScenario(request.headers.authorization);
    if (scenario === undefined) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
      return;
    }
    const params = new URLSearchParams(query);
    const live = liveSalesOf(scenario.session);
    if (live.failing) {
      send(response, 503, { code: "unavailable", message: "" });
      return;
    }
    if (path === "/api/producers/me/sales/recent") {
      const limit = Number(params.get("limit") ?? 5);
      live.reads += 1;
      const own = scenario.session.includes("~");
      const before = scenario.sales !== true ? [] : (own && live.before) || recentSales();
      live.before = before;
      send(response, 200, [...live.sold, ...before].slice(0, limit));
    } else {
      const period = params.get("period") ?? "";
      if (!["7d", "30d", "90d"].includes(period)) {
        send(response, 400, { code: "invalid_sales_query", message: "" });
        return;
      }
      const summary = salesSummary(period, scenario.sales === true ? {} : null);
      const arrived = { tickets: 2 * live.sold.length, salesCents: 24_000 * live.sold.length };
      for (const totals of [summary, summary.daily.at(-1)]) {
        totals.tickets += arrived.tickets;
        totals.salesCents += arrived.salesCents;
      }
      send(response, 200, summary);
    }
    return;
  }

  if (
    url === "/api/producers/me" &&
    (request.headers.authorization === `Bearer ${token}` ||
      buyerScenario(request.headers.authorization) !== undefined)
  ) {
    // The test buyer has an account and no producer profile, as the API answers (SPEC-016 §6).
    send(response, ...noProducer);
    return;
  }

  const moneyPath =
    /^\/api\/producers\/me\/(balance|pix-account|withdrawals(?:\/[^/]+(?:\/(?:authorize|signature))?)?)$/.exec(
      path,
    );
  if (moneyPath !== null) {
    const scenario = producerScenario(request.headers.authorization);
    if (scenario === undefined) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
      return;
    }
    const body = request.method === "GET" ? null : await readBody(request);
    send(response, ...moneyAnswer(scenario, request.method, moneyPath[1], body));
    return;
  }

  if (await participantsRoute(request, response, path)) {
    return;
  }
  if (await doorRoute(request, response, path)) {
    return;
  }

  if (await eventRoute(request, response, path, query)) {
    return;
  }

  if (url === "/api/producers/me" || url === "/api/events") {
    const scenario = producerScenario(request.headers.authorization);
    if (scenario === undefined) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
      return;
    }
    const key = `${scenario.session} ${url}`;
    const count = (calls.get(key) ?? 0) + 1;
    calls.set(key, count);
    const [status, body] =
      url === "/api/events"
        ? scenario.ownEvents
          ? [200, ownEventList(scenario.session)]
          : scenario.events(count, scenario.session)
        : scenario.me(count, scenario.session);
    // A verification sent in this run is in analysis.
    const sent = onboarding.get(scenario.session)?.kyc;
    send(
      response,
      status,
      url === "/api/producers/me" && status === 200 && sent !== undefined
        ? { ...body, compliance: { status: sent, hasOpenRfi: false } }
        : url === "/api/events" && status === 200
          ? withLiveSales(body, scenario.session)
          : body,
    );
    return;
  }

  if (url === "/api/producers/onboarding/rfi") {
    const scenario = producerScenario(request.headers.authorization);
    if (scenario === undefined) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
    } else if (request.method === "POST") {
      const body = await readBody(request);
      send(response, ...answerRfi(scenario, body, request.headers["idempotency-key"]));
    } else {
      send(response, ...readRfi(scenario));
    }
    return;
  }

  if (await onboardingRoute(request, response, url.split("?")[0])) {
    return;
  }

  const cover = /^\/covers\/([a-z0-9-]+)\.svg$/.exec(url);
  if (cover !== null) {
    response.writeHead(200, { "Content-Type": "image/svg+xml" });
    response.end(coverSvg(cover[1]));
    return;
  }

  const holderChange = /^\/api\/me\/tickets\/([^/?]+)\/holder$/.exec(url);
  if (holderChange !== null && request.method === "PUT") {
    const { authorization } = request.headers;
    const body = await readBody(request);
    send(response, ...changeHolder(authorization, decodeURIComponent(holderChange[1]), body));
    return;
  }

  const myTicket = /^\/api\/me\/tickets(?:\/([^/?]+))?$/.exec(url);
  if (myTicket !== null) {
    const authorization = request.headers.authorization;
    if (authorization !== `Bearer ${token}` && buyerScenario(authorization) === undefined) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
      return;
    }
    const id = myTicket[1] === undefined ? undefined : decodeURIComponent(myTicket[1]);
    // The API checks the id is a UUID v4 before reading it (ParseUUIDPipe): Nest's 400, no code.
    if (id !== undefined && !uuidV4.test(id)) {
      send(response, 400, {
        message: "Validation failed (uuid v4 is expected)",
        error: "Bad Request",
        statusCode: 400,
      });
      return;
    }
    send(response, ...myTickets(authorization, id));
    return;
  }

  if (url === "/api/me/holder-suggestion") {
    if (request.headers.authorization !== `Bearer ${token}`) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
    } else {
      send(response, 200, holderSuggestion);
    }
    return;
  }

  if (url.startsWith("/api/purchases")) {
    if (request.headers.authorization !== `Bearer ${token}`) {
      send(response, 401, { code: "invalid_auth_token", message: "" });
      return;
    }
    const body = await readBody(request);
    if (request.method === "POST" && url === "/api/purchases") {
      const [status, payload] = createPurchase(body ?? {}, request.headers["idempotency-key"]);
      send(response, status, payload);
      return;
    }
    const match = /^\/api\/purchases\/([^/?]+)(\/pix|\/stream|\/holders)?$/.exec(url);
    const record = match === null ? undefined : purchases.get(match[1]);
    if (record === undefined) {
      send(response, 404, { code: "purchase_not_found", message: "" });
      return;
    }
    if (request.method === "PUT" && match[2] === "/holders") {
      send(response, ...saveHolders(record, body ?? {}));
      return;
    }
    if (request.method === "POST" && match[2] === "/pix") {
      const [status, payload] = createPix(record, body ?? {});
      send(response, status, payload);
      return;
    }
    if (request.method === "GET" && match[2] === "/stream") {
      openStream(record, response);
      return;
    }
    send(response, 200, view(record));
    return;
  }

  send(response, 404, { code: "not_found", message: "Not found." });
}).listen(port);
