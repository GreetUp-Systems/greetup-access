import "reflect-metadata";

import { randomUUID } from "node:crypto";

import { type ApiConfig } from "@access/config";
import { PrismaClient } from "@access/database";
import { type INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module";
import { configureApplication } from "../src/app.setup";
import {
  PRIVY_GATEWAY,
  type PrivyGateway,
  type VerifiedPrivyPrincipal,
} from "../src/common/privy/privy.types";
import { COVER_STORAGE } from "../src/common/storage/cover-storage.types";
import { type ParticipantsView } from "../src/tickets/participants.types";
import { FakeCoverStorage } from "./fake-cover-storage";
import { stellarTestConfig } from "./test-stellar-config";
import { ticketsTestConfig } from "./test-tickets-config";

const ownerDatabaseUrl = "postgresql://test:test@localhost:5433/access_test";

const config: ApiConfig = {
  appEnv: "test",
  apiPort: 0,
  databaseUrl: "postgresql://access_runtime:test_runtime@localhost:5433/access_test",
  databaseDirectUrl: ownerDatabaseUrl,
  redisUrl: "redis://localhost:6380",
  healthCheckTimeoutMs: 250,
  privyAppId: "test-app-id",
  privyAppSecret: "test-app-secret",
  privyJwtVerificationKey: "test-verification-key",
  privyApiTimeoutMs: 500,
  databaseBlindPayWebhookUrl:
    "postgresql://access_blindpay_webhook_login:test_webhook@localhost:5433/access_test",
  blindPayApiKey: "blindpay-test-key",
  blindPayInstanceId: "in_test",
  blindPayBaseUrl: "https://api.blindpay.com/v1",
  // Built at runtime: the same test-only value the other suites use for the webhook secret.
  blindPayWebhookSecret: `whsec_${Buffer.from("test").toString("base64")}`,
  blindPayApiTimeoutMs: 500,
  blindPayAllowedRedirectOrigins: ["http://localhost:3000"],
  blindPayPartnerFeeId: undefined,
  ticketMinPriceCents: 6_000,
  purchaseMaxTotalCents: 4_000_000,
  corsOrigins: [],
  ...stellarTestConfig,
  ...ticketsTestConfig,
};

const users = {
  host: { token: "list-host", privyUserId: "did:privy:list-host" },
  rival: { token: "list-rival", privyUserId: "did:privy:list-rival" },
  guest: { token: "list-guest", privyUserId: "did:privy:list-guest" },
} as const;
type TestUser = (typeof users)[keyof typeof users];

const hourMs = 60 * 60 * 1_000;

const notUsed = (): never => {
  throw new Error("not used");
};

const privy: PrivyGateway = {
  async verifyAccessToken(token: string): Promise<VerifiedPrivyPrincipal> {
    const user = Object.values(users).find((candidate) => candidate.token === token);
    if (user === undefined) {
      throw new Error("invalid token");
    }
    return { privyUserId: user.privyUserId, sessionId: `${token}-session` };
  },
  getIdentity: notUsed,
  findStellarWallet: notUsed,
  createStellarWallet: notUsed,
};

interface SeededTicket {
  /** Null for a ticket sold before the holders existed. */
  holder: { firstName: string; lastName: string; email?: string; document?: string } | null;
  type?: "Pista" | "Camarote";
  entered?: boolean;
  status?: "ISSUED" | "PENDING_MINT";
  tokenId?: number;
}

const person = (firstName: string, lastName: string, document?: string) => ({
  firstName,
  lastName,
  ...(document === undefined ? {} : { document }),
});

describe("participants integration (SPEC-012)", () => {
  let app: INestApplication;
  let ownerPrisma: PrismaClient;
  let seeded: Awaited<ReturnType<typeof seed>>;
  let nextToken = 0;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
      .overrideProvider(PRIVY_GATEWAY)
      .useValue(privy)
      .overrideProvider(COVER_STORAGE)
      .useValue(new FakeCoverStorage())
      .compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
    ownerPrisma = new PrismaClient({ datasources: { db: { url: ownerDatabaseUrl } } });
  });

  async function cleanDatabase(): Promise<void> {
    await ownerPrisma.outboxEvent.deleteMany();
    await ownerPrisma.ticketCheckIn.deleteMany();
    await ownerPrisma.ticketHolder.deleteMany();
    await ownerPrisma.ticket.deleteMany();
    await ownerPrisma.purchase.deleteMany();
    await ownerPrisma.ticketType.deleteMany();
    await ownerPrisma.event.deleteMany();
    await ownerPrisma.producerProfile.deleteMany();
    await ownerPrisma.walletAccount.deleteMany();
    await ownerPrisma.user.deleteMany();
  }

  const createUser = (user: TestUser, letter: string) =>
    ownerPrisma.user.create({
      data: {
        privyUserId: user.privyUserId,
        email: `${user.token}@example.com`,
        wallet: {
          create: {
            privyWalletId: `${user.token}-wallet`,
            stellarAddress: `G${letter.repeat(55)}`,
          },
        },
      },
    });

  async function createEvent(producerId: string, slug: string, startsInHours: number) {
    const event = await ownerPrisma.event.create({
      data: {
        producerId,
        slug,
        name: slug,
        startsAt: new Date(Date.now() + startsInHours * hourMs),
        capacity: 6_000,
        status: "PUBLISHED",
      },
    });
    const type = (name: string, order: number) =>
      ownerPrisma.ticketType.create({
        data: {
          eventId: event.id,
          producerId,
          name,
          priceCents: 6_000,
          quantity: 5_500,
          createdAt: new Date(Date.now() + order * 1_000),
        },
      });
    return {
      ...event,
      types: { Pista: await type("Pista", 0), Camarote: await type("Camarote", 1) },
    };
  }

  async function sell(
    event: Awaited<ReturnType<typeof createEvent>>,
    buyerUserId: string,
    ticket: SeededTicket,
  ) {
    const ticketTypeId = event.types[ticket.type ?? "Pista"].id;
    const status = ticket.status ?? "ISSUED";
    const purchase = await ownerPrisma.purchase.create({
      data: {
        buyerUserId,
        producerId: event.producerId,
        eventId: event.id,
        ticketTypeId,
        quantity: 1,
        unitPriceCents: 6_000,
        subtotalCents: 6_000,
        idempotencyKey: randomUUID(),
        status: status === "ISSUED" ? "TICKET_ISSUED" : "PAYMENT_CONFIRMED",
      },
    });
    const sold = await ownerPrisma.ticket.create({
      data: {
        purchaseId: purchase.id,
        producerId: event.producerId,
        eventId: event.id,
        ticketTypeId,
        ownerUserId: buyerUserId,
        status,
        tokenId: status === "ISSUED" ? (ticket.tokenId ?? (nextToken += 1)) : null,
        issuedAt: status === "ISSUED" ? new Date() : null,
      },
    });
    if (ticket.holder !== null) {
      const { firstName, lastName, email, document } = ticket.holder;
      await ownerPrisma.ticketHolder.create({
        data: {
          purchaseId: purchase.id,
          eventId: event.id,
          position: 1,
          firstName,
          lastName,
          email: email ?? `${firstName.toLowerCase()}@example.com`,
          document: document ?? null,
          ticketId: sold.id,
        },
      });
    }
    if (ticket.entered === true) {
      await ownerPrisma.ticketCheckIn.create({
        data: {
          ticketId: sold.id,
          eventId: event.id,
          producerId: event.producerId,
          attemptId: randomUUID(),
          method: "QR",
        },
      });
    }
    return sold;
  }

  async function seed() {
    const host = await createUser(users.host, "C");
    const rival = await createUser(users.rival, "D");
    const guest = await createUser(users.guest, "E");
    const profile = async (userId: string, displayName: string) =>
      (await ownerPrisma.producerProfile.create({ data: { userId, displayName } })).id;
    const hostProducer = await profile(host.id, "Casa");
    const rivalProducer = await profile(rival.id, "Rival");
    const tonight = await createEvent(hostProducer, "noite", 1);
    const elsewhere = await createEvent(rivalProducer, "outro-lugar", 1);
    return { host, rival, guest, tonight, elsewhere };
  }

  beforeEach(async () => {
    await cleanDatabase();
    seeded = await seed();
  });

  afterAll(async () => {
    await cleanDatabase();
    await app.close();
    await ownerPrisma.$disconnect();
  });

  const post = (user: TestUser, eventId: string, route: "search" | "export", body: object = {}) =>
    request(app.getHttpServer())
      .post(`/api/events/${eventId}/participants/${route}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send(body);
  const search = async (body: object = {}, eventId = seeded.tonight.id) =>
    (await post(users.host, eventId, "search", body).expect(200)).body as ParticipantsView;
  const names = (view: ParticipantsView) => view.items.map((item) => item.holderName ?? item.email);

  /** Five tickets: two entered, one without a holder, one being issued. */
  async function sellFive() {
    const { tonight, guest } = seeded;
    await sell(tonight, guest.id, { holder: person("Érica", "Santana"), entered: true });
    await sell(tonight, guest.id, {
      holder: person("Ana", "Beatriz Rocha"),
      type: "Camarote",
      entered: true,
      tokenId: 10_074,
    });
    await sell(tonight, guest.id, { holder: null });
    await sell(tonight, guest.id, { holder: person("Ana", "Alves"), status: "PENDING_MINT" });
    await sell(tonight, guest.id, {
      holder: { ...person("Bruno", "Azevedo"), email: "bruno_100%@example.com" },
      type: "Camarote",
    });
  }

  it("lists who has a ticket in the order of the names, with the numbers of the event", async () => {
    await sellFive();
    const view = await search();
    expect(names(view)).toEqual([
      "Ana Alves",
      "Ana Beatriz Rocha",
      "Bruno Azevedo",
      "Érica Santana",
      "list-guest@example.com",
    ]);
    expect(view).toMatchObject({
      door: "open",
      total: 5,
      ticketTypes: [
        { name: "Pista", sold: 3 },
        { name: "Camarote", sold: 2 },
      ],
      counts: { all: 5, entered: 2 },
      nextCursor: null,
    });
    expect(view.items[0]).toMatchObject({ code: null, checkedInAt: null, documentMasked: null });
    expect(view.items[1]).toMatchObject({
      code: "AX-10074",
      ticketType: "Camarote",
      email: "ana@example.com",
      checkedInAt: expect.stringMatching(/Z$/),
      purchasedAt: expect.stringMatching(/Z$/),
    });
  });

  it.each([
    ["erica", ["Érica Santana"]],
    ["rocha ana", ["Ana Beatriz Rocha"]],
    ["AX-10074", ["Ana Beatriz Rocha"]],
    ["10074", ["Ana Beatriz Rocha"]],
    ["LIST-GUEST@", ["list-guest@example.com"]],
    ["100%", ["Bruno Azevedo"]],
    ["o_1", ["Bruno Azevedo"]],
    ["%", ["Bruno Azevedo"]],
    ["\\", []],
    ["ninguém", []],
  ])("finds %j whatever the accents, and takes no sign as a wildcard", async (query, expected) => {
    await sellFive();
    const view = await search({ query });
    expect(names(view)).toEqual(expected);
    expect(view.counts.all).toBe(expected.length);
    expect(view.total).toBe(5);
  });

  it("counts under the search and the type, and not under the entry filter", async () => {
    await sellFive();
    const camarote = seeded.tonight.types.Camarote.id;
    const entered = await search({ entry: "entered", ticketTypeId: camarote });
    expect(names(entered)).toEqual(["Ana Beatriz Rocha"]);
    expect(entered.counts).toEqual({ all: 2, entered: 1 });
    const missing = await search({ entry: "not_entered", query: "ana" });
    expect(names(missing)).toEqual(["Ana Alves"]);
    // "Ana" is also in Santana.
    expect(missing.counts).toEqual({ all: 3, entered: 2 });
  });

  it("goes on from where a page ended, even with a sale in between", async () => {
    await sellFive();
    const first = await search({ limit: 2 });
    expect(names(first)).toEqual(["Ana Alves", "Ana Beatriz Rocha"]);
    await sell(seeded.tonight, seeded.guest.id, { holder: person("Alice", "Bandeira") });
    const second = await search({ limit: 2, cursor: first.nextCursor });
    expect(names(second)).toEqual(["Bruno Azevedo", "Érica Santana"]);
    const third = await search({ limit: 2, cursor: second.nextCursor });
    expect(names(third)).toEqual(["list-guest@example.com"]);
    expect(third.nextCursor).toBeNull();
  });

  it("shows only the current holder, and never the whole CPF", async () => {
    const { tonight, guest } = seeded;
    await ownerPrisma.event.update({
      where: { id: tonight.id },
      data: { requiresHolderDocument: true },
    });
    const ticket = await sell(tonight, guest.id, {
      holder: person("Marina", "Alves", "52998224725"),
    });
    await ownerPrisma.ticketHolder.updateMany({
      where: { ticketId: ticket.id },
      data: { replacedAt: new Date() },
    });
    await ownerPrisma.ticketHolder.create({
      data: {
        purchaseId: ticket.purchaseId,
        eventId: tonight.id,
        position: 1,
        firstName: "Caio",
        lastName: "Nogueira",
        email: "caio@example.com",
        document: "11144477735",
        ticketId: ticket.id,
      },
    });
    const listed = await post(users.host, tonight.id, "search").expect(200);
    expect(names(listed.body as ParticipantsView)).toEqual(["Caio Nogueira"]);
    expect(listed.text).toContain("•••.444.777-••");
    const file = await post(users.host, tonight.id, "export").expect(200);
    expect(file.text).toContain("Caio;Nogueira;caio@example.com;•••.444.777-••;Pista;");
    for (const secret of ["Marina", "52998224725", "11144477735"]) {
      expect(listed.text + file.text).not.toContain(secret);
    }
  });

  it("leaves out an order that was not paid", async () => {
    const { tonight, guest } = seeded;
    const purchase = await ownerPrisma.purchase.create({
      data: {
        buyerUserId: guest.id,
        producerId: tonight.producerId,
        eventId: tonight.id,
        ticketTypeId: tonight.types.Pista.id,
        quantity: 1,
        unitPriceCents: 6_000,
        subtotalCents: 6_000,
        idempotencyKey: randomUUID(),
        status: "INITIATED",
      },
    });
    await ownerPrisma.ticketHolder.create({
      data: {
        purchaseId: purchase.id,
        eventId: tonight.id,
        position: 1,
        firstName: "Quase",
        lastName: "Comprou",
        email: "quase@example.com",
      },
    });
    await expect(search()).resolves.toMatchObject({ total: 0, items: [], counts: { all: 0 } });
  });

  it("exports what is on the screen, and logs no one's data", async () => {
    await sellFive();
    const log = jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    const file = await post(users.host, seeded.tonight.id, "export", {
      query: "ana",
      entry: "entered",
    });
    const logged = JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(file.status).toBe(200);
    expect(file.headers["content-type"]).toBe("text/csv; charset=utf-8");
    expect(file.headers["cache-control"]).toBe("no-store");
    expect(file.headers["content-disposition"]).toBe(
      'attachment; filename="participantes-noite.csv"',
    );
    expect(file.text.split("\r\n").map((line) => line.split(";")[0])).toEqual([
      "\uFEFFNome",
      "Ana",
      "Érica",
      "",
    ]);
    expect(logged).toContain(`Participants of event ${seeded.tonight.id} exported: 2 lines.`);
    expect(logged).not.toMatch(/ana|example\.com/i);
  });

  it("keeps the list of a cancelled event, without a door", async () => {
    await sellFive();
    await ownerPrisma.event.update({
      where: { id: seeded.tonight.id },
      data: { status: "CANCELLED" },
    });
    await expect(search()).resolves.toMatchObject({ door: null, total: 5 });
  });

  it("belongs to the event's producer", async () => {
    await sellFive();
    for (const route of ["search", "export"] as const) {
      const rival = await post(users.rival, seeded.tonight.id, route).expect(404);
      expect(rival.body).toMatchObject({ code: "event_not_found" });
      const guest = await post(users.guest, seeded.tonight.id, route).expect(404);
      expect(guest.body).toMatchObject({ code: "producer_not_found" });
      await request(app.getHttpServer())
        .post(`/api/events/${seeded.tonight.id}/participants/${route}`)
        .expect(401);
    }
  });

  it("does not mix in the tickets the producer bought elsewhere", async () => {
    await sell(seeded.elsewhere, seeded.host.id, { holder: person("Casa", "Compra") });
    await expect(search()).resolves.toMatchObject({ total: 0, items: [] });
    await post(users.host, seeded.elsewhere.id, "search").expect(404);
  });

  it.each([
    { entry: "late" },
    { ticketTypeId: "pista" },
    { limit: 201 },
    { query: "a".repeat(101) },
    { cursor: "not-a-cursor" },
    { cursor: Buffer.from('{"sortName":"a"}').toString("base64url") },
    { extra: true },
  ])("refuses %j", async (body) => {
    const response = await post(users.host, seeded.tonight.id, "search", body).expect(400);
    expect(response.body).toMatchObject({ code: "invalid_participants_filter" });
  });

  it("answers quickly with five thousand tickets", async () => {
    const { tonight, guest } = seeded;
    await ownerPrisma.$executeRaw`
      WITH "bought" AS (
        INSERT INTO "purchases" ("id", "buyer_user_id", "producer_id", "event_id", "ticket_type_id",
          "quantity", "unit_price_cents", "subtotal_cents", "idempotency_key", "status", "updated_at")
        SELECT gen_random_uuid(), ${guest.id}::uuid, ${tonight.producerId}::uuid, ${tonight.id}::uuid,
          ${tonight.types.Pista.id}::uuid, 1, 6000, 6000, 'many-' || n, 'ticket_issued', now()
        FROM generate_series(1, 5000) n
        RETURNING "id"
      ), "minted" AS (
        INSERT INTO "tickets" ("id", "purchase_id", "producer_id", "event_id", "ticket_type_id",
          "owner_user_id", "status", "token_id", "issued_at", "updated_at")
        SELECT gen_random_uuid(), "id", ${tonight.producerId}::uuid, ${tonight.id}::uuid,
          ${tonight.types.Pista.id}::uuid, ${guest.id}::uuid, 'issued',
          200000 + row_number() OVER (), now(), now()
        FROM "bought"
        RETURNING "id", "purchase_id", "token_id"
      )
      INSERT INTO "ticket_holders" ("id", "purchase_id", "event_id", "position", "first_name",
        "last_name", "email", "ticket_id")
      SELECT gen_random_uuid(), "purchase_id", ${tonight.id}::uuid, 1, 'Pessoa',
        'Número ' || "token_id", 'pessoa' || "token_id" || '@example.com', "id"
      FROM "minted"
    `;
    // The table grew at once: the planner has to know, as autovacuum tells it in the real database.
    await ownerPrisma.$executeRaw`ANALYZE`;
    const timed = async (run: () => Promise<unknown>): Promise<number> => {
      const startedAt = performance.now();
      await run();
      return performance.now() - startedAt;
    };
    const times = {
      page: await timed(() => search()),
      found: await timed(() => search({ query: "numero 203" })),
      file: await timed(async () => {
        const file = await post(users.host, tonight.id, "export").expect(200);
        expect(file.text.split("\r\n")).toHaveLength(5_002);
      }),
    };
    expect(times.page).toBeLessThan(1_500);
    expect(times.found).toBeLessThan(1_500);
    expect(times.file).toBeLessThan(3_000);
  }, 50_000);
});
