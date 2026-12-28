import "reflect-metadata";

import { createHmac, randomUUID } from "node:crypto";

import { type ApiConfig } from "@access/config";
import { type Prisma, PrismaClient } from "@access/database";
import { type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module";
import { configureApplication } from "../src/app.setup";
import {
  BLINDPAY_GATEWAY,
  type BlindPayGateway,
  type BlindPayPayin,
  type BlindPayPayinQuote,
  type BlindPayPayinQuoteInput,
} from "../src/common/blindpay/blindpay.types";
import {
  PRIVY_GATEWAY,
  type PrivyGateway,
  type VerifiedPrivyPrincipal,
} from "../src/common/privy/privy.types";
import { TicketQrService } from "../src/tickets/ticket-qr.service";
import { stellarTestConfig } from "./test-stellar-config";
import { ticketsTestConfig } from "./test-tickets-config";

const ownerDatabaseUrl = "postgresql://test:test@localhost:5433/access_test";
const webhookDatabaseUrl =
  "postgresql://access_blindpay_webhook_login:test_webhook@localhost:5433/access_test";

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
  databaseBlindPayWebhookUrl: webhookDatabaseUrl,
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
  host: { token: "holders-host", privyUserId: "did:privy:holders-host" },
  rival: { token: "holders-rival", privyUserId: "did:privy:holders-rival" },
  marina: { token: "holders-marina", privyUserId: "did:privy:holders-marina" },
  bruno: { token: "holders-bruno", privyUserId: "did:privy:holders-bruno" },
} as const;
type TestUser = (typeof users)[keyof typeof users];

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

const payins: string[] = [];
const blindPay: Pick<BlindPayGateway, "createPayinQuote" | "createPayin"> = {
  async createPayinQuote(input: BlindPayPayinQuoteInput): Promise<BlindPayPayinQuote> {
    return {
      id: `qu_${randomUUID()}`,
      expiresAt: new Date(Date.now() + 5 * 60_000),
      senderAmount: input.requestAmountCents,
      receiverAmount: 1_000,
      commercialQuotation: 5.42,
      blindpayQuotation: 5.5,
      flatFee: 0,
      partnerFeeAmount: 0,
    };
  },
  async createPayin(quoteId: string): Promise<BlindPayPayin> {
    payins.push(quoteId);
    return { id: `pi_${quoteId.slice(3)}`, status: "processing", pixCode: `pix-${quoteId}` };
  },
};

// Numbers that pass the check digits and are used as examples; nobody's data.
const cpfs = ["529.982.247-25", "111.444.777-35", "123.456.789-09"] as const;
const marina = { firstName: "Marina", lastName: "Alves", email: "marina@example.com" };
const joao = { firstName: "João Pedro", lastName: "Teixeira", email: "joao@example.com" };
const ana = { firstName: "Ana", lastName: "Sá", email: "ana@example.com" };

describe("ticket holders integration", () => {
  let app: INestApplication;
  let ownerPrisma: PrismaClient;
  let runtimePrisma: PrismaClient;
  let webhookPrisma: PrismaClient;
  let seeded: Awaited<ReturnType<typeof seed>>;
  let sequence = 0;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
      .overrideProvider(PRIVY_GATEWAY)
      .useValue(privy)
      .overrideProvider(BLINDPAY_GATEWAY)
      .useValue(blindPay)
      .compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
    ownerPrisma = new PrismaClient({ datasources: { db: { url: ownerDatabaseUrl } } });
    runtimePrisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
    webhookPrisma = new PrismaClient({ datasources: { db: { url: webhookDatabaseUrl } } });
  });

  async function cleanDatabase(): Promise<void> {
    await ownerPrisma.blindPayWebhookDelivery.deleteMany();
    await ownerPrisma.outboxEvent.deleteMany();
    await ownerPrisma.ticketCheckIn.deleteMany();
    await ownerPrisma.ticketHolder.deleteMany();
    await ownerPrisma.ticket.deleteMany();
    await ownerPrisma.purchase.deleteMany();
    await ownerPrisma.ticketType.deleteMany();
    await ownerPrisma.event.deleteMany();
    await ownerPrisma.stellarAccountProvisioning.deleteMany();
    await ownerPrisma.blindPayCustomer.deleteMany();
    await ownerPrisma.producerProfile.deleteMany();
    await ownerPrisma.walletAccount.deleteMany();
    await ownerPrisma.user.deleteMany();
  }

  async function createUser(user: TestUser, letter: string) {
    return ownerPrisma.user.create({
      data: {
        privyUserId: user.privyUserId,
        email: `${user.token.slice("holders-".length)}@example.com`,
        wallet: {
          create: {
            privyWalletId: `${user.token}-wallet`,
            stellarAddress: `G${letter.repeat(55)}`,
          },
        },
      },
      include: { wallet: true },
    });
  }

  async function createProducer(user: Awaited<ReturnType<typeof createUser>>) {
    return ownerPrisma.producerProfile.create({
      data: {
        userId: user.id,
        displayName: "Casa",
        stellarProvisioning: {
          create: { walletAccountId: user.wallet!.id, network: "testnet", status: "ACTIVE" },
        },
        blindPayCustomers: {
          create: {
            externalCustomerId: `re_${user.id}`,
            providerIdempotencyKey: user.id,
            customerType: "INDIVIDUAL",
            creationStatus: "CREATED",
            kycStatus: "APPROVED",
            externalBlockchainWalletId: `bw_${user.id}`,
          },
        },
      },
    });
  }

  /** Starting in an hour: on sale, and with the door already open. */
  async function createEvent(producerId: string, requiresHolderDocument: boolean) {
    const event = await ownerPrisma.event.create({
      data: {
        producerId,
        slug: `festival-${randomUUID().slice(0, 8)}`,
        name: "Festival",
        startsAt: new Date(Date.now() + 60 * 60_000),
        capacity: 100,
        status: "PUBLISHED",
        requiresHolderDocument,
      },
    });
    const ticketType = await ownerPrisma.ticketType.create({
      data: { eventId: event.id, producerId, name: "Pista", priceCents: 6_000, quantity: 100 },
    });
    return { id: event.id, ticketTypeId: ticketType.id };
  }

  async function seed() {
    const host = await createUser(users.host, "C");
    const rival = await createUser(users.rival, "D");
    const marinaUser = await createUser(users.marina, "E");
    const brunoUser = await createUser(users.bruno, "F");
    const hostProducer = await createProducer(host);
    const rivalProducer = await createProducer(rival);
    return {
      host,
      rival,
      marinaUser,
      brunoUser,
      hostProducer,
      rivalProducer,
      plain: await createEvent(hostProducer.id, false),
      asking: await createEvent(hostProducer.id, true),
    };
  }

  beforeEach(async () => {
    await cleanDatabase();
    payins.length = 0;
    seeded = await seed();
  });

  afterAll(async () => {
    await cleanDatabase();
    await Promise.all(
      [runtimePrisma, webhookPrisma, ownerPrisma].map((prisma) => prisma.$disconnect()),
    );
    await app.close();
  });

  function api(user: TestUser) {
    const server = app.getHttpServer();
    const auth = `Bearer ${user.token}`;
    return {
      get: (path: string) => request(server).get(path).set("Authorization", auth),
      post: (path: string, body?: object) =>
        request(server)
          .post(path)
          .set("Authorization", auth)
          .set("Idempotency-Key", randomUUID())
          .send(body),
      put: (path: string, body: object) =>
        request(server).put(path).set("Authorization", auth).send(body),
      patch: (path: string, body: object) =>
        request(server).patch(path).set("Authorization", auth).send(body),
    };
  }

  async function order(user: TestUser, event: { ticketTypeId: string }, quantity: number) {
    const created = await api(user)
      .post("/api/purchases", { ticketTypeId: event.ticketTypeId, quantity })
      .expect(201);
    return { id: created.body.id as string, totalCents: created.body.totalCents as number };
  }

  const save = (user: TestUser, purchaseId: string, holders: unknown[]) =>
    api(user).put(`/api/purchases/${purchaseId}/holders`, { holders });
  const pay = (user: TestUser, purchase: { id: string; totalCents: number }) =>
    api(user).post(`/api/purchases/${purchase.id}/pix`, {
      expectedTotalCents: purchase.totalCents,
    });
  const read = (user: TestUser, eventId: string, body: object) =>
    api(user).post(`/api/events/${eventId}/check-ins`, { attemptId: randomUUID(), ...body });

  function confirm(purchaseId: string) {
    return ownerPrisma.purchase
      .findUniqueOrThrow({ where: { id: purchaseId } })
      .then(async ({ externalPayinId }) => {
        const body = JSON.stringify({
          webhook_event: "payin.complete",
          id: externalPayinId,
          status: "completed",
        });
        const messageId = `msg_holders_${(sequence += 1)}`;
        const timestamp = Math.floor(Date.now() / 1_000);
        const signature = createHmac("sha256", Buffer.from("test", "utf8"))
          .update(Buffer.from(`${messageId}.${timestamp}.${body}`, "utf8"))
          .digest("base64");
        await request(app.getHttpServer())
          .post("/api/webhooks/blindpay")
          .set("Content-Type", "application/json")
          .set("svix-id", messageId)
          .set("svix-timestamp", String(timestamp))
          .set("svix-signature", `v1,${signature}`)
          .send(body)
          .expect(200);
      });
  }

  /** A paid order with its tickets issued, in the order of the holders. */
  async function issued(
    user: TestUser,
    event: { ticketTypeId: string },
    holders: Array<typeof marina & { document?: string }>,
  ) {
    const purchase = await order(user, event, holders.length);
    await save(user, purchase.id, holders).expect(200);
    await pay(user, purchase).expect(200);
    await confirm(purchase.id);
    const rows = await ownerPrisma.ticketHolder.findMany({
      where: { purchaseId: purchase.id },
      orderBy: { position: "asc" },
    });
    for (const { ticketId } of rows) {
      await ownerPrisma.ticket.update({
        where: { id: ticketId! },
        data: { status: "ISSUED", tokenId: (sequence += 1), issuedAt: new Date() },
      });
    }
    return rows.map(({ ticketId }) => ticketId!);
  }

  const ticketOf = async (user: TestUser, ticketId: string) =>
    (await api(user).get(`/api/me/tickets/${ticketId}`).expect(200)).body as {
      code: string;
      qrToken: string;
      holderName: string | null;
    };
  const change = (user: TestUser, ticketId: string, holder: object) =>
    api(user).put(`/api/me/tickets/${ticketId}/holder`, holder);

  describe("before the payment", () => {
    it("keeps the whole list tidied and gives it back only to who bought", async () => {
      const purchase = await order(users.marina, seeded.plain, 2);
      const fresh = await api(users.marina).get(`/api/purchases/${purchase.id}`).expect(200);
      expect(fresh.body).toMatchObject({ requiresHolderDocument: false, holders: [] });
      expect(Date.parse(fresh.body.reservedUntil) - Date.parse(fresh.body.createdAt)).toBe(600_000);

      await save(users.marina, purchase.id, [
        { firstName: " MARINA ", lastName: "alves", email: "Marina@Example.com" },
        // The event does not ask for the CPF: it is not stored.
        { ...joao, document: cpfs[0] },
      ]).expect(200);
      // Saving again replaces the list.
      const saved = await save(users.marina, purchase.id, [marina, joao]).expect(200);
      expect(saved.body.holders).toEqual([
        { ...marina, document: null },
        { ...joao, document: null },
      ]);
      const reloaded = await api(users.marina).get(`/api/purchases/${purchase.id}`).expect(200);
      expect(reloaded.body.holders).toEqual(saved.body.holders);
      await expect(ownerPrisma.ticketHolder.count()).resolves.toBe(2);
      await expect(ownerPrisma.ticketHolder.count({ where: { document: null } })).resolves.toBe(2);

      const other = await save(users.bruno, purchase.id, [ana, ana]).expect(404);
      expect(other.body.code).toBe("purchase_not_found");
      await request(app.getHttpServer()).put(`/api/purchases/${purchase.id}/holders`).expect(401);
    });

    it("says the place and the field that are wrong, without repeating what was typed", async () => {
      const purchase = await order(users.marina, seeded.asking, 2);
      await save(users.marina, purchase.id, [
        { ...marina, document: cpfs[0] },
        { ...joao, document: cpfs[1] },
      ]).expect(200);

      const wrong = await save(users.marina, purchase.id, [
        { ...marina, lastName: "A", document: "529.982.247-24" },
        { firstName: "Ana 2", lastName: "Sá", email: "ana", document: cpfs[2] },
      ]).expect(400);
      expect(wrong.body).toMatchObject({
        code: "invalid_holders",
        errors: [
          { position: 1, field: "lastName" },
          { position: 1, field: "document" },
          { position: 2, field: "firstName" },
          { position: 2, field: "email" },
        ],
      });
      expect(JSON.stringify(wrong.body)).not.toMatch(/529|Ana 2/);

      for (const holders of [[], [marina], [marina, joao, ana]]) {
        const response = await save(users.marina, purchase.id, holders).expect(400);
        expect(response.body).toMatchObject({ code: "invalid_holders", errors: [] });
      }
      await api(users.marina)
        .put(`/api/purchases/${purchase.id}/holders`, { holders: "all" })
        .expect(400);
      // What was refused left the previous list in place.
      const kept = await api(users.marina).get(`/api/purchases/${purchase.id}`).expect(200);
      expect(kept.body.holders).toEqual([
        { ...marina, document: "52998224725" },
        { ...joao, document: "11144477735" },
      ]);
    });

    it.each(["plain", "asking"] as const)(
      "creates no Pix while a holder is missing, whatever the number of attempts (%s)",
      async (event) => {
        const purchase = await order(users.marina, seeded[event], 2);

        const refused = await Promise.all(
          Array.from({ length: 6 }, () => pay(users.marina, purchase)),
        );
        for (const response of refused) {
          expect(response.status).toBe(409);
          expect(response.body.code).toBe("purchase_holders_missing");
        }
        expect(payins).toHaveLength(0);

        await save(users.marina, purchase.id, [
          { ...marina, document: cpfs[0] },
          { ...joao, document: cpfs[1] },
        ]).expect(200);
        await pay(users.marina, purchase).expect(200);
        expect(payins).toHaveLength(1);
        // The Pix exists: from here on a holder only changes in the ticket.
        const late = await save(users.marina, purchase.id, [
          { ...ana, document: cpfs[2] },
          { ...joao, document: cpfs[1] },
        ]).expect(409);
        expect(late.body.code).toBe("purchase_holders_locked");
      },
    );

    it("stores one of the lists sent together, never a mix", async () => {
      const purchase = await order(users.marina, seeded.plain, 2);
      const lists = ["Um", "Dois", "Cinco", "Seis", "Sete"].map((lastName) => [
        { ...marina, lastName },
        { ...joao, lastName },
      ]);

      const responses = await Promise.all(
        lists.map((holders) => save(users.marina, purchase.id, holders)),
      );
      expect(responses.map(({ status }) => status)).toEqual(lists.map(() => 200));
      const stored = await ownerPrisma.ticketHolder.findMany({ orderBy: { position: "asc" } });
      expect(stored.map(({ position }) => position)).toEqual([1, 2]);
      expect(stored[0]!.lastName).toBe(stored[1]!.lastName);
    });

    it("refuses a CPF twice in the order or in the event, and says where", async () => {
      const first = await order(users.marina, seeded.asking, 2);
      const twice = await save(users.marina, first.id, [
        { ...marina, document: cpfs[0] },
        { ...joao, document: cpfs[0] },
      ]).expect(409);
      expect(twice.body.code).toBe("holder_document_repeated");
      expect(twice.body.positions).toHaveLength(1);
      await expect(ownerPrisma.ticketHolder.count()).resolves.toBe(0);

      await save(users.marina, first.id, [
        { ...marina, document: cpfs[0] },
        { ...joao, document: cpfs[1] },
      ]).expect(200);
      const second = await order(users.bruno, seeded.asking, 2);
      const taken = await save(users.bruno, second.id, [
        { ...ana, document: cpfs[2] },
        { ...ana, document: cpfs[1] },
      ]).expect(409);
      expect(taken.body).toMatchObject({ code: "holder_document_repeated", positions: [2] });

      // The same e-mail may repeat, and the same CPF in another event too (T5).
      await ownerPrisma.event.update({
        where: { id: seeded.plain.id },
        data: { requiresHolderDocument: true },
      });
      const elsewhere = await order(users.bruno, seeded.plain, 2);
      await save(users.bruno, elsewhere.id, [
        { ...ana, document: cpfs[0] },
        { ...ana, document: cpfs[1] },
      ]).expect(200);
    });

    it("lets a lapsed order be made again with the same people", async () => {
      const document = cpfs[0];
      const age = (id: string, minutes: number) =>
        ownerPrisma.purchase.update({
          where: { id },
          data: { createdAt: new Date(Date.now() - minutes * 60_000) },
        });
      const lapsed = await order(users.marina, seeded.asking, 1);
      await save(users.marina, lapsed.id, [{ ...marina, document }]).expect(200);
      await age(lapsed.id, 10.2);

      // Someone else waits the extra minute of a Pix that could still be being created.
      const others = await order(users.bruno, seeded.asking, 1);
      await save(users.bruno, others.id, [{ ...ana, document }]).expect(409);
      const again = await order(users.marina, seeded.asking, 1);
      await save(users.marina, again.id, [{ ...marina, document }]).expect(200);

      const expired = await save(users.marina, lapsed.id, [{ ...marina, document }]).expect(409);
      expect(expired.body.code).toBe("purchase_expired");
      await expect(
        ownerPrisma.purchase.findUniqueOrThrow({ where: { id: lapsed.id } }),
      ).resolves.toMatchObject({ status: "PAYMENT_FAILED", failureCode: "reservation_expired" });
      const view = await api(users.marina).get(`/api/purchases/${lapsed.id}`).expect(200);
      expect(view.body).toMatchObject({
        reservedUntil: null,
        holders: [{ ...marina, document: null }],
      });

      await age(again.id, 11.2);
      await save(users.bruno, others.id, [{ ...ana, document }]).expect(200);
    });

    it("suggests the name last used with the account's e-mail", async () => {
      const suggestion = () => api(users.marina).get("/api/me/holder-suggestion").expect(200);
      expect((await suggestion()).body).toEqual({
        firstName: null,
        lastName: null,
        email: "marina@example.com",
      });

      const purchase = await order(users.marina, seeded.plain, 2);
      await save(users.marina, purchase.id, [joao, marina]).expect(200);
      expect((await suggestion()).body).toEqual(marina);
      // Someone else informing the same e-mail does not name the account.
      const others = await order(users.bruno, seeded.plain, 1);
      await save(users.bruno, others.id, [{ ...marina, firstName: "Outra" }]).expect(200);
      expect((await suggestion()).body).toEqual(marina);
    });
  });

  describe("the event's CPF", () => {
    const ask = (user: TestUser, eventId: string, requiresHolderDocument: boolean) =>
      api(user).patch(`/api/events/${eventId}`, { requiresHolderDocument });

    it("is asked for only before the first ticket is reserved or sold", async () => {
      const on = await ask(users.host, seeded.plain.id, true).expect(200);
      expect(on.body.requiresHolderDocument).toBe(true);
      await ask(users.host, seeded.plain.id, false).expect(200);

      const purchase = await order(users.marina, seeded.plain, 1);
      const refused = await ask(users.host, seeded.plain.id, true).expect(409);
      expect(refused.body.code).toBe("event_has_sales");
      await ownerPrisma.purchase.update({
        where: { id: purchase.id },
        data: { status: "PAYMENT_FAILED" },
      });
      await ask(users.host, seeded.plain.id, true).expect(200);
      await ask(users.rival, seeded.plain.id, false).expect(404);
    });

    it("does not get in the way of people buying while the producer changes the event", async () => {
      const edits = [true, false, true, false];
      const [changes, orders] = await Promise.all([
        Promise.all(edits.map((on) => ask(users.host, seeded.plain.id, on))),
        Promise.all(
          Array.from({ length: 8 }, () =>
            api(users.marina).post("/api/purchases", {
              ticketTypeId: seeded.plain.ticketTypeId,
              quantity: 1,
            }),
          ),
        ),
      ]);

      expect(orders.map(({ status }) => status)).toEqual(orders.map(() => 201));
      for (const { status } of changes) {
        expect([200, 409]).toContain(status);
      }
    });

    it("is erased from every holder, the replaced ones included, when it stops being asked", async () => {
      const [ticketId] = await issued(users.marina, seeded.asking, [
        { ...marina, document: cpfs[0] },
      ]);
      await change(users.marina, ticketId!, { ...joao, document: cpfs[1] }).expect(200);
      const open = await order(users.bruno, seeded.asking, 1);
      await save(users.bruno, open.id, [{ ...ana, document: cpfs[2] }]).expect(200);
      await expect(
        ownerPrisma.ticketHolder.count({ where: { document: { not: null } } }),
      ).resolves.toBe(3);

      // Together with someone saving one: either it is erased or it is never stored.
      await Promise.all([
        ask(users.host, seeded.asking.id, false).expect(200),
        save(users.bruno, open.id, [{ ...ana, document: cpfs[2] }]).expect(200),
      ]);
      await expect(
        ownerPrisma.ticketHolder.count({ where: { document: { not: null } } }),
      ).resolves.toBe(0);
      await expect(ownerPrisma.ticketHolder.count()).resolves.toBe(3);
    });
  });

  describe("after the payment", () => {
    it("gives each ticket to the holder of its place, once, even with the webhook repeated", async () => {
      const purchase = await order(users.marina, seeded.plain, 3);
      await save(users.marina, purchase.id, [marina, joao, ana]).expect(200);
      await pay(users.marina, purchase).expect(200);
      await confirm(purchase.id);
      const first = await ownerPrisma.ticketHolder.findMany({ orderBy: { position: "asc" } });
      expect(new Set(first.map(({ ticketId }) => ticketId)).size).toBe(3);
      expect(first.every(({ ticketId }) => ticketId !== null)).toBe(true);

      await Promise.all([confirm(purchase.id), confirm(purchase.id)]);
      await expect(
        ownerPrisma.ticketHolder.findMany({ orderBy: { position: "asc" } }),
      ).resolves.toEqual(first);
      await expect(ownerPrisma.ticket.count()).resolves.toBe(3);
      await expect(ticketOf(users.marina, first[1]!.ticketId!)).resolves.toMatchObject({
        holderName: "João Pedro Teixeira",
      });
    });

    it("keeps a ticket sold before the holders existed as it was", async () => {
      const purchase = await order(users.marina, seeded.plain, 1);
      const sold = await ownerPrisma.purchase.update({
        where: { id: purchase.id },
        data: { status: "TICKET_ISSUED" },
      });
      const ticket = await ownerPrisma.ticket.create({
        data: {
          purchaseId: sold.id,
          producerId: sold.producerId,
          eventId: sold.eventId,
          ticketTypeId: sold.ticketTypeId,
          ownerUserId: sold.buyerUserId,
          status: "ISSUED",
          tokenId: (sequence += 1),
          issuedAt: new Date(),
        },
      });

      const { holderName, qrToken } = await ticketOf(users.marina, ticket.id);
      expect(holderName).toBeNull();
      const refused = await change(users.marina, ticket.id, joao).expect(409);
      expect(refused.body.code).toBe("ticket_without_holder");
      const entry = await read(users.host, seeded.plain.id, { qrToken });
      expect(entry.body).toMatchObject({ result: "admitted", ticket: { holderName: null } });
    });

    it("shows the name and the masked CPF at the door, never the whole number", async () => {
      const [first, second] = await issued(users.marina, seeded.asking, [
        { ...marina, document: cpfs[0] },
        { ...joao, document: cpfs[1] },
      ]);
      const { qrToken, code } = await ticketOf(users.marina, first!);

      const admitted = await read(users.host, seeded.asking.id, { qrToken });
      const ticket = {
        code,
        ticketType: "Pista",
        holderName: "Marina Alves",
        holderDocumentMasked: "•••.982.247-••",
      };
      expect(admitted.body).toMatchObject({ result: "admitted", ticket });
      const used = await read(users.host, seeded.asking.id, { qrToken });
      expect(used.body).toMatchObject({ result: "already_used", ticket });

      const other = await ticketOf(users.marina, second!);
      const typed = await api(users.host)
        .get(`/api/events/${seeded.asking.id}/entry/tickets/${other.code}`)
        .expect(200);
      expect(typed.body).toEqual({
        code: other.code,
        ticketType: "Pista",
        holderName: "João Pedro Teixeira",
        holderDocumentMasked: "•••.444.777-••",
        holderEmailMasked: "joa•••@example.com",
        checkedInAt: null,
      });
      const entry = await api(users.host).get(`/api/events/${seeded.asking.id}/entry`).expect(200);
      expect(entry.body.recent).toMatchObject([{ code, holderName: "Marina Alves" }]);
      const everything = JSON.stringify([admitted.body, used.body, typed.body, entry.body]);
      expect(everything).not.toMatch(/52998224725|11144477735|529\.982|111\.444/);
    });

    it("changes the holder until the entry, and the previous QR Code stops working", async () => {
      const [ticketId] = await issued(users.marina, seeded.asking, [
        { ...marina, document: cpfs[0] },
      ]);
      const before = await ticketOf(users.marina, ticketId!);

      const changed = await change(users.marina, ticketId!, {
        firstName: "JOÃO pedro",
        lastName: "TEIXEIRA",
        email: joao.email,
        document: cpfs[1],
      }).expect(200);
      expect(changed.body).toMatchObject({ holderName: "João Pedro Teixeira" });
      expect(changed.body.qrToken).not.toBe(before.qrToken);
      // The same request again keeps the QR Code that it answered.
      const repeated = await change(users.marina, ticketId!, {
        ...joao,
        document: cpfs[1],
      }).expect(200);
      expect(repeated.body.qrToken).toBe(changed.body.qrToken);

      const history = await ownerPrisma.ticketHolder.findMany({ orderBy: { createdAt: "asc" } });
      expect(history).toMatchObject([
        { ...marina, position: 1, ticketId, replacedAt: expect.any(Date) },
        { ...joao, position: 1, ticketId, replacedAt: null },
      ]);

      const old = await read(users.host, seeded.asking.id, { qrToken: before.qrToken });
      expect(old.body).toEqual({ result: "invalid" });
      const entry = await read(users.host, seeded.asking.id, { qrToken: changed.body.qrToken });
      expect(entry.body).toMatchObject({
        result: "admitted",
        ticket: { holderName: "João Pedro Teixeira" },
      });
      const late = await change(users.marina, ticketId!, { ...ana, document: cpfs[2] }).expect(409);
      expect(late.body.code).toBe("ticket_already_used");
      await expect(ownerPrisma.ticketHolder.count()).resolves.toBe(2);
    });

    it("refuses a change that is wrong, repeated or of someone else's ticket", async () => {
      const [first] = await issued(users.marina, seeded.asking, [
        { ...marina, document: cpfs[0] },
        { ...joao, document: cpfs[1] },
      ]);

      const wrong = await change(users.marina, first!, { ...ana, lastName: "1" }).expect(400);
      expect(wrong.body).toMatchObject({
        code: "invalid_holder",
        fields: ["lastName", "document"],
      });
      const repeated = await change(users.marina, first!, { ...ana, document: cpfs[1] });
      expect(repeated.status).toBe(409);
      expect(repeated.body.code).toBe("holder_document_repeated");
      for (const user of [users.bruno, users.host]) {
        const others = await change(user, first!, { ...ana, document: cpfs[2] }).expect(404);
        expect(others.body.code).toBe("ticket_not_found");
      }
      // Nothing above took the holder away; correcting only the name keeps the CPF.
      await expect(ownerPrisma.ticketHolder.count({ where: { replacedAt: null } })).resolves.toBe(
        2,
      );
      await change(users.marina, first!, { ...ana, document: cpfs[0] }).expect(200);
    });

    it("never lets the previous holder in and changes the holder at the same time", async () => {
      const tickets = await issued(
        users.marina,
        seeded.plain,
        Array.from({ length: 10 }, () => marina),
      );
      const outcomes = await Promise.all(
        tickets.map(async (ticketId, index) => {
          const { qrToken } = await ticketOf(users.marina, ticketId);
          const enter = () => read(users.host, seeded.plain.id, { qrToken });
          const swap = () => change(users.marina, ticketId, joao);
          const [entry, changed] =
            index % 2 === 0
              ? await Promise.all([enter(), swap()])
              : await Promise.all([swap(), enter()]).then(
                  ([left, right]) => [right, left] as const,
                );
          return `${entry.body.result as string}/${changed.status}`;
        }),
      );

      for (const outcome of outcomes) {
        expect(["admitted/409", "invalid/200"]).toContain(outcome);
      }
      const entered = outcomes.filter((outcome) => outcome.startsWith("admitted")).length;
      await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(entered);
      await expect(
        ownerPrisma.ticketHolder.count({ where: { replacedAt: { not: null } } }),
      ).resolves.toBe(10 - entered);
    });
  });

  it("gives each role of the database only its part of a holder", async () => {
    const [ticketId] = await issued(users.marina, seeded.asking, [
      { ...marina, document: cpfs[0] },
    ]);
    const open = await order(users.marina, seeded.asking, 1);
    const as = <T>(
      context: { user?: string; producer?: string },
      operation: (transaction: Prisma.TransactionClient) => Promise<T>,
    ): Promise<T> =>
      runtimePrisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`
          SELECT set_config('app.current_user_id', ${context.user ?? ""}, true),
            set_config('app.current_producer_id', ${context.producer ?? ""}, true)
        `;
        return operation(transaction);
      });
    const buyer = { user: seeded.marinaUser.id };
    const host = { user: seeded.host.id, producer: seeded.hostProducer.id };
    const rival = { user: seeded.rival.id, producer: seeded.rivalProducer.id };

    // Only who bought reads the rows; the producer reads the masked ones, of the own events.
    const counted = [buyer, host, rival, { user: seeded.brunoUser.id }, {}].map((context) =>
      as(context, (transaction) => transaction.ticketHolder.count()),
    );
    await expect(Promise.all(counted)).resolves.toEqual([1, 0, 0, 0, 0]);
    const door = (context: { user?: string; producer?: string }) =>
      as(
        context,
        (transaction) =>
          transaction.$queryRaw<
            Array<Record<string, unknown>>
          >`SELECT * FROM "event_ticket_holders"(${[ticketId]}::uuid[])`,
      );
    await expect(door(host)).resolves.toMatchObject([
      { holder_ticket_id: ticketId, holder_document_masked: "•••.982.247-••" },
    ]);
    for (const context of [rival, buyer, {}]) {
      await expect(door(context)).resolves.toEqual([]);
    }

    // A holder is replaced, never rewritten, and a paid one is never removed.
    await expect(
      as(buyer, (transaction) => transaction.ticketHolder.updateMany({ data: { firstName: "X" } })),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(buyer, (transaction) => transaction.ticketHolder.deleteMany()),
    ).resolves.toEqual({ count: 0 });
    const row = { eventId: seeded.asking.id, position: 1, ...ana };
    const paid = await ownerPrisma.ticketHolder.findFirstOrThrow();
    for (const [context, data] of [
      [{ user: seeded.brunoUser.id }, { ...row, purchaseId: open.id }],
      [host, { ...row, purchaseId: open.id }],
      [buyer, { ...row, purchaseId: open.id, position: 2 }],
      [buyer, { ...row, purchaseId: open.id, eventId: seeded.plain.id }],
      [buyer, { ...row, purchaseId: open.id, ticketId: ticketId! }],
      [buyer, { ...row, purchaseId: paid.purchaseId }],
    ] as const) {
      await expect(
        as(context, (transaction) => transaction.ticketHolder.create({ data })),
      ).rejects.toThrow(/row-level security/);
    }
    await as(
      rival,
      (transaction) =>
        transaction.$executeRaw`SELECT "erase_event_holder_documents"(${seeded.asking.id}::uuid)`,
    );
    await as(
      rival,
      (transaction) =>
        transaction.$executeRaw`
        SELECT "release_lapsed_holder_documents"(${seeded.asking.id}::uuid, ARRAY['52998224725'])
      `,
    );
    await expect(ownerPrisma.ticketHolder.findFirstOrThrow()).resolves.toEqual(paid);

    // The payment confirmation links tickets without reading who the people are.
    await expect(
      webhookPrisma.$queryRaw`SELECT "purchase_id", "position" FROM "ticket_holders"`,
    ).resolves.toHaveLength(1);
    for (const column of ["first_name", "email", "document"]) {
      await expect(
        webhookPrisma.$queryRawUnsafe(`SELECT "${column}" FROM "ticket_holders"`),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it("signs each QR Code for its holder", async () => {
    const [first, second] = await issued(users.marina, seeded.plain, [marina, joao]);
    const qr = app.get(TicketQrService);
    const holders = await ownerPrisma.ticketHolder.findMany({ orderBy: { position: "asc" } });
    const { qrToken } = await ticketOf(users.marina, first!);
    expect(qr.verify(qrToken, seeded.marinaUser.id, holders[0]!.id)).toBe(true);
    expect(qr.verify(qrToken, seeded.marinaUser.id, holders[1]!.id)).toBe(false);
    expect((await ticketOf(users.marina, second!)).qrToken).not.toBe(qrToken);
  });
});
