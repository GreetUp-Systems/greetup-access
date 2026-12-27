import "reflect-metadata";

import { createHmac, randomBytes, randomUUID } from "node:crypto";

import { type ApiConfig } from "@access/config";
import { type Prisma, PrismaClient } from "@access/database";
import { type INestApplication } from "@nestjs/common";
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
import { TicketQrService } from "../src/tickets/ticket-qr.service";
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
  host: { token: "door-host", privyUserId: "did:privy:door-host" },
  rival: { token: "door-rival", privyUserId: "did:privy:door-rival" },
  guest: { token: "door-guest", privyUserId: "did:privy:door-guest" },
} as const;
type TestUser = (typeof users)[keyof typeof users];

const hourMs = 60 * 60 * 1_000;
// Sold before the holders existed; the ones with a holder are in holders.integration.spec.ts.
const withoutHolder = { holderName: null, holderDocumentMasked: null };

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

describe("event entry integration", () => {
  let app: INestApplication;
  let ownerPrisma: PrismaClient;
  let runtimePrisma: PrismaClient;
  let qr: TicketQrService;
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
    qr = app.get(TicketQrService);
    ownerPrisma = new PrismaClient({ datasources: { db: { url: ownerDatabaseUrl } } });
    runtimePrisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
  });

  async function cleanDatabase(): Promise<void> {
    await ownerPrisma.emailNotification.deleteMany();
    await ownerPrisma.walletActivation.deleteMany();
    await ownerPrisma.outboxEvent.deleteMany();
    await ownerPrisma.ticketCheckIn.deleteMany();
    await ownerPrisma.ticket.deleteMany();
    await ownerPrisma.purchase.deleteMany();
    await ownerPrisma.ticketType.deleteMany();
    await ownerPrisma.event.deleteMany();
    await ownerPrisma.producerProfile.deleteMany();
    await ownerPrisma.walletAccount.deleteMany();
    await ownerPrisma.user.deleteMany();
  }

  async function createUser(user: TestUser, letter: string) {
    return ownerPrisma.user.create({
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
  }

  async function createEvent(
    producerId: string,
    name: string,
    startsInHours: number,
    status: "PUBLISHED" | "CANCELLED" | "DRAFT" = "PUBLISHED",
  ) {
    const event = await ownerPrisma.event.create({
      data: {
        producerId,
        slug: `${name.toLowerCase().replaceAll(" ", "-")}-${randomUUID().slice(0, 8)}`,
        name,
        startsAt: new Date(Date.now() + startsInHours * hourMs),
        capacity: 50,
        status,
      },
    });
    const ticketType = await ownerPrisma.ticketType.create({
      data: { eventId: event.id, producerId, name: "Pista", priceCents: 6_000, quantity: 40 },
    });
    return { ...event, ticketType };
  }

  async function createTicket(
    event: Awaited<ReturnType<typeof createEvent>>,
    ownerUserId: string,
    status: "ISSUED" | "PENDING_MINT" = "ISSUED",
    ticketTypeId = event.ticketType.id,
  ) {
    const issued = status === "ISSUED";
    const purchase = await ownerPrisma.purchase.create({
      data: {
        buyerUserId: ownerUserId,
        producerId: event.producerId,
        eventId: event.id,
        ticketTypeId,
        quantity: 1,
        unitPriceCents: 6_000,
        subtotalCents: 6_000,
        idempotencyKey: randomUUID(),
        status: issued ? "TICKET_ISSUED" : "PAYMENT_CONFIRMED",
      },
    });
    const tokenId = issued ? (nextToken += 1) : null;
    const ticket = await ownerPrisma.ticket.create({
      data: {
        purchaseId: purchase.id,
        producerId: event.producerId,
        eventId: event.id,
        ticketTypeId,
        ownerUserId,
        status,
        tokenId,
        issuedAt: issued ? new Date() : null,
      },
    });
    return {
      id: ticket.id,
      ownerUserId,
      code: `AX-${String(tokenId).padStart(4, "0")}`,
      qrToken: qr.sign(ticket.id, ownerUserId, null),
    };
  }

  async function seed() {
    const host = await createUser(users.host, "C");
    const rival = await createUser(users.rival, "D");
    const guest = await createUser(users.guest, "E");
    const hostProducer = await ownerPrisma.producerProfile.create({
      data: { userId: host.id, displayName: "Casa" },
    });
    const rivalProducer = await ownerPrisma.producerProfile.create({
      data: { userId: rival.id, displayName: "Rival" },
    });
    const tonight = await createEvent(hostProducer.id, "Festival", 1);
    const jazz = await createEvent(hostProducer.id, "Noite de Jazz", 2);
    const elsewhere = await createEvent(rivalProducer.id, "Outro lugar", 1);
    return { host, rival, guest, hostProducer, rivalProducer, tonight, jazz, elsewhere };
  }

  beforeEach(async () => {
    await cleanDatabase();
    seeded = await seed();
  });

  afterAll(async () => {
    await cleanDatabase();
    await runtimePrisma.$disconnect();
    await ownerPrisma.$disconnect();
    await app.close();
  });

  const get = (user: TestUser, path: string) =>
    request(app.getHttpServer()).get(path).set("Authorization", `Bearer ${user.token}`);
  const read = (user: TestUser, eventId: string, body: object) =>
    request(app.getHttpServer())
      .post(`/api/events/${eventId}/check-ins`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ attemptId: randomUUID(), ...body });

  it("lets a valid ticket in once and records it with its event", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);

    const first = await read(users.host, seeded.tonight.id, { qrToken: ticket.qrToken });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      result: "admitted",
      ticket: { code: ticket.code, ticketType: "Pista", ...withoutHolder },
      checkedInAt: expect.any(String),
      entered: 1,
    });

    const second = await read(users.host, seeded.tonight.id, { qrToken: ticket.qrToken });
    expect(second.body).toEqual({
      result: "already_used",
      ticket: { code: ticket.code, ticketType: "Pista", ...withoutHolder },
      checkedInAt: first.body.checkedInAt,
    });

    const checkIn = await ownerPrisma.ticketCheckIn.findUniqueOrThrow({
      where: { ticketId: ticket.id },
    });
    expect(checkIn).toMatchObject({ method: "QR", chainTxHash: null, chainRecordedAt: null });
    await expect(ownerPrisma.outboxEvent.findMany()).resolves.toMatchObject([
      {
        eventType: "checkin.registered",
        aggregateId: ticket.id,
        payload: { ticketId: ticket.id, checkInId: checkIn.id },
      },
    ]);
  });

  it("admits a single one of many simultaneous readings of the same ticket", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);

    const readings = await Promise.all(
      Array.from({ length: 8 }, () =>
        read(users.host, seeded.tonight.id, { qrToken: ticket.qrToken }),
      ),
    );

    const results = readings.map((reading) => reading.body.result as string).sort();
    expect(results).toEqual(["admitted", ...Array<string>(7).fill("already_used")]);
    await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(1);
    await expect(ownerPrisma.outboxEvent.count()).resolves.toBe(1);
  });

  it("answers the same attempt the same way, for a phone that lost the first response", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);
    const attemptId = randomUUID();

    const [first, repeated] = await Promise.all([
      read(users.host, seeded.tonight.id, { qrToken: ticket.qrToken, attemptId }),
      read(users.host, seeded.tonight.id, { qrToken: ticket.qrToken, attemptId }),
    ]);
    expect(first.body.result).toBe("admitted");
    expect(repeated.body).toMatchObject({
      result: "admitted",
      checkedInAt: first.body.checkedInAt,
    });
    await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(1);
    await expect(ownerPrisma.outboxEvent.count()).resolves.toBe(1);
  });

  it("tells a ticket of another event of the producer, and hides everyone else's", async () => {
    const jazz = await createTicket(seeded.jazz, seeded.guest.id);
    const rivals = await createTicket(seeded.elsewhere, seeded.guest.id);
    // Bought by the producer: visible to them as a holder, still not a ticket of their door.
    const bought = await createTicket(seeded.elsewhere, seeded.host.id);

    const other = await read(users.host, seeded.tonight.id, { qrToken: jazz.qrToken });
    expect(other.body).toEqual({
      result: "other_event",
      ticket: { code: jazz.code, ticketType: "Pista", ...withoutHolder },
      eventName: "Noite de Jazz",
    });
    for (const { qrToken, code } of [rivals, bought]) {
      const byQr = await read(users.host, seeded.tonight.id, { qrToken });
      expect(byQr.body).toEqual({ result: "invalid" });
      const byCode = await read(users.host, seeded.tonight.id, { code });
      expect(byCode.body).toEqual({ result: "invalid" });
    }
    await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(0);
  });

  it("refuses forged, stale and unknown codes without telling them apart", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);
    const pending = await createTicket(seeded.tonight, seeded.guest.id, "PENDING_MINT");
    const jazz = await createTicket(seeded.jazz, seeded.guest.id);
    const forged = ({ id }: { id: string }): string =>
      `AT1.${id.replaceAll("-", "")}.${createHmac("sha256", randomBytes(32)).update(id).digest("base64url")}`;

    for (const qrToken of [
      forged(ticket),
      // The signature comes first: not even that it belongs to another event is told.
      forged(jazz),
      qr.sign(ticket.id, seeded.rival.id, null),
      qr.sign(randomUUID(), seeded.guest.id, null),
      pending.qrToken,
      "https://example.com",
      "x".repeat(5_000),
    ]) {
      const response = await read(users.host, seeded.tonight.id, { qrToken });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ result: "invalid" });
    }
    await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(0);
  });

  it("checks a typed code with the holder's masked e-mail before letting it in", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);
    const jazz = await createTicket(seeded.jazz, seeded.guest.id);
    const path = `/api/events/${seeded.tonight.id}/entry/tickets`;

    const found = await get(users.host, `${path}/${ticket.code.toLowerCase()}`).expect(200);
    expect(found.body).toEqual({
      code: ticket.code,
      ticketType: "Pista",
      ...withoutHolder,
      holderEmailMasked: "doo•••@example.com",
      checkedInAt: null,
    });
    await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(0);

    const admitted = await read(users.host, seeded.tonight.id, { code: ticket.code });
    expect(admitted.body.result).toBe("admitted");
    await expect(
      ownerPrisma.ticketCheckIn.findUniqueOrThrow({ where: { ticketId: ticket.id } }),
    ).resolves.toMatchObject({ method: "CODE" });
    const used = await get(users.host, `${path}/${ticket.code}`).expect(200);
    expect(used.body.checkedInAt).toBe(admitted.body.checkedInAt);

    for (const code of [jazz.code, "AX-999999", "AX-1", "nothing"]) {
      await get(users.host, `${path}/${code}`)
        .expect(404)
        .expect(({ body }) => expect(body.code).toBe("ticket_not_found"));
    }
  });

  it("reads tickets only while the door is open", async () => {
    const producerId = seeded.hostProducer.id;
    const tomorrow = await createEvent(producerId, "Amanha", 13);
    const over = await createEvent(producerId, "Passou", -25);
    const cancelled = await createEvent(producerId, "Cancelado", 1, "CANCELLED");

    for (const [event, code] of [
      [tomorrow, "door_not_open"],
      [over, "door_closed"],
      [cancelled, "event_without_door"],
    ] as const) {
      const ticket = await createTicket(event, seeded.guest.id);
      const reading = await read(users.host, event.id, { qrToken: ticket.qrToken });
      expect(reading.status).toBe(409);
      expect(reading.body.code).toBe(code);
      await get(users.host, `/api/events/${event.id}/entry/tickets/${ticket.code}`).expect(409);
    }
    const early = await read(users.host, tomorrow.id, { code: "AX-0001" });
    expect(early.body.opensAt).toBe(
      new Date(tomorrow.startsAt.getTime() - 12 * hourMs).toISOString(),
    );
    await expect(ownerPrisma.ticketCheckIn.count()).resolves.toBe(0);
  });

  it("counts who entered by ticket type, with the last entries first", async () => {
    const box = await ownerPrisma.ticketType.create({
      data: {
        eventId: seeded.tonight.id,
        producerId: seeded.hostProducer.id,
        name: "Camarote",
        priceCents: 9_000,
        quantity: 10,
      },
    });
    const first = await createTicket(seeded.tonight, seeded.guest.id);
    await createTicket(seeded.tonight, seeded.guest.id, "PENDING_MINT");
    const last = await createTicket(seeded.tonight, seeded.guest.id, "ISSUED", box.id);
    const path = `/api/events/${seeded.tonight.id}/entry`;

    const before = await get(users.host, path).expect(200);
    expect(before.body).toMatchObject({
      sold: 3,
      entered: 0,
      firstEntryAt: null,
      lastEntryAt: null,
      recent: [],
    });

    const entries = [
      await read(users.host, seeded.tonight.id, { qrToken: first.qrToken }),
      await read(users.host, seeded.tonight.id, { qrToken: last.qrToken }),
    ].map((response) => response.body.checkedInAt as string);

    const after = await get(users.host, path).expect(200);
    expect(after.body).toEqual({
      door: {
        state: "open",
        opensAt: new Date(seeded.tonight.startsAt.getTime() - 12 * hourMs).toISOString(),
        closesAt: new Date(seeded.tonight.startsAt.getTime() + 24 * hourMs).toISOString(),
      },
      sold: 3,
      entered: 2,
      ticketTypes: [
        { id: seeded.tonight.ticketType.id, name: "Pista", sold: 2, entered: 1 },
        { id: box.id, name: "Camarote", sold: 1, entered: 1 },
      ],
      firstEntryAt: entries[0],
      lastEntryAt: entries[1],
      recent: [
        { code: last.code, ticketType: "Camarote", holderName: null, checkedInAt: entries[1] },
        { code: first.code, ticketType: "Pista", holderName: null, checkedInAt: entries[0] },
      ],
    });
    const event = await get(users.host, `/api/events/${seeded.tonight.id}`).expect(200);
    expect(event.body.door).toEqual({
      opensAt: after.body.door.opensAt,
      closesAt: after.body.door.closesAt,
    });
  });

  it("keeps the door to its own producer", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);

    const rival = await read(users.rival, seeded.tonight.id, { qrToken: ticket.qrToken });
    expect(rival.status).toBe(404);
    expect(rival.body.code).toBe("event_not_found");
    await get(users.rival, `/api/events/${seeded.tonight.id}/entry`).expect(404);
    const guest = await read(users.guest, seeded.tonight.id, { qrToken: ticket.qrToken });
    expect(guest.status).toBe(404);
    expect(guest.body.code).toBe("producer_not_found");
    await request(app.getHttpServer()).get(`/api/events/${seeded.tonight.id}/entry`).expect(401);

    for (const body of [
      {},
      { qrToken: ticket.qrToken, code: ticket.code },
      { qrToken: ticket.qrToken, attemptId: "1" },
      { code: 42 },
    ]) {
      const response = await read(users.host, seeded.tonight.id, body);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe("invalid_check_in");
    }
  });

  it("gives the API's role no way to change, remove or forge an entry", async () => {
    const ticket = await createTicket(seeded.tonight, seeded.guest.id);
    const pending = await createTicket(seeded.tonight, seeded.guest.id, "PENDING_MINT");
    await read(users.host, seeded.tonight.id, { qrToken: ticket.qrToken });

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
    const host = { user: seeded.host.id, producer: seeded.hostProducer.id };
    const entry = {
      ticketId: pending.id,
      eventId: seeded.tonight.id,
      producerId: seeded.hostProducer.id,
      attemptId: randomUUID(),
      method: "QR" as const,
    };

    await expect(
      as(host, (transaction) =>
        transaction.ticketCheckIn.updateMany({ data: { checkedInAt: new Date(0) } }),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(as(host, (transaction) => transaction.ticketCheckIn.deleteMany())).rejects.toThrow(
      /permission denied/,
    );

    // Not issued yet, of another event, already on the chain, or in another producer's name.
    const jazz = await createTicket(seeded.jazz, seeded.guest.id);
    const fresh = await createTicket(seeded.tonight, seeded.guest.id);
    for (const data of [
      entry,
      { ...entry, ticketId: jazz.id },
      { ...entry, ticketId: fresh.id, chainRecordedAt: new Date() },
    ]) {
      await expect(
        as(host, (transaction) => transaction.ticketCheckIn.create({ data })),
      ).rejects.toThrow(/row-level security/);
    }
    await expect(
      as({ user: seeded.rival.id, producer: seeded.rivalProducer.id }, (transaction) =>
        transaction.ticketCheckIn.create({ data: { ...entry, ticketId: fresh.id } }),
      ),
    ).rejects.toThrow(/row-level security/);

    const visible = (context: { user?: string; producer?: string }) =>
      as(context, (transaction) => transaction.ticketCheckIn.count());
    await expect(visible(host)).resolves.toBe(1);
    await expect(visible({ user: seeded.guest.id })).resolves.toBe(1);
    await expect(
      visible({ user: seeded.rival.id, producer: seeded.rivalProducer.id }),
    ).resolves.toBe(0);
    await expect(visible({})).resolves.toBe(0);
  });
});
