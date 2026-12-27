import "reflect-metadata";

import { randomUUID } from "node:crypto";

import { PrismaClient, PrismaService } from "@access/database";

import { type TicketContractGateway } from "../src/chain/ticket-contract.gateway";
import { RecordCheckInRepository } from "../src/tickets/record-check-in.repository";
import { RecordCheckInService } from "../src/tickets/record-check-in.service";

const ownerDatabaseUrl = "postgresql://test:test@localhost:5433/access_test";
const workerDatabaseUrl = "postgresql://access_worker_login:test_worker@localhost:5433/access_test";

describe("RecordCheckInJob integration", () => {
  const ownerPrisma = new PrismaClient({ datasources: { db: { url: ownerDatabaseUrl } } });
  const workerPrisma = new PrismaService(workerDatabaseUrl, true, "access_worker");
  const contract = { checkIn: jest.fn() };
  const service = new RecordCheckInService(
    new RecordCheckInRepository(workerPrisma),
    contract as unknown as TicketContractGateway,
  );

  async function cleanDatabase(): Promise<void> {
    await ownerPrisma.emailNotification.deleteMany();
    await ownerPrisma.outboxEvent.deleteMany();
    await ownerPrisma.ticketCheckIn.deleteMany();
    await ownerPrisma.ticket.deleteMany();
    await ownerPrisma.purchase.deleteMany();
    await ownerPrisma.ticketType.deleteMany();
    await ownerPrisma.event.deleteMany();
    await ownerPrisma.producerProfile.deleteMany();
    await ownerPrisma.walletActivation.deleteMany();
    await ownerPrisma.walletAccount.deleteMany();
    await ownerPrisma.user.deleteMany();
  }

  beforeAll(async () => {
    await workerPrisma.onModuleInit();
  });

  beforeEach(async () => {
    await cleanDatabase();
    contract.checkIn.mockReset().mockResolvedValue({ transactionHash: "a".repeat(64) });
  });

  afterAll(async () => {
    await cleanDatabase();
    await workerPrisma.$disconnect();
    await ownerPrisma.$disconnect();
  });

  async function enteredTicket(): Promise<string> {
    const user = await ownerPrisma.user.create({
      data: { privyUserId: `did:privy:${randomUUID()}`, email: `${randomUUID()}@example.com` },
    });
    const producer = await ownerPrisma.producerProfile.create({
      data: { userId: user.id, displayName: "Produtora" },
    });
    const scope = { producerId: producer.id };
    const event = await ownerPrisma.event.create({
      data: {
        ...scope,
        slug: `show-${randomUUID().slice(0, 8)}`,
        name: "Show",
        startsAt: new Date(),
        capacity: 10,
        status: "PUBLISHED",
      },
    });
    const ticketType = await ownerPrisma.ticketType.create({
      data: { ...scope, eventId: event.id, name: "Pista", priceCents: 6_000, quantity: 10 },
    });
    const purchase = await ownerPrisma.purchase.create({
      data: {
        ...scope,
        buyerUserId: user.id,
        eventId: event.id,
        ticketTypeId: ticketType.id,
        quantity: 1,
        unitPriceCents: 6_000,
        subtotalCents: 6_000,
        idempotencyKey: randomUUID(),
        status: "TICKET_ISSUED",
      },
    });
    const ticket = await ownerPrisma.ticket.create({
      data: {
        ...scope,
        purchaseId: purchase.id,
        eventId: event.id,
        ticketTypeId: ticketType.id,
        ownerUserId: user.id,
        status: "ISSUED",
        tokenId: 7,
        issuedAt: new Date(),
        checkIn: {
          create: { ...scope, eventId: event.id, attemptId: randomUUID(), method: "QR" },
        },
      },
    });
    return ticket.id;
  }

  it("records an entry once, however many times the job runs", async () => {
    const ticketId = await enteredTicket();

    await expect(service.record(ticketId)).resolves.toBe("recorded");
    const recorded = await ownerPrisma.ticketCheckIn.findUniqueOrThrow({ where: { ticketId } });
    expect(recorded).toMatchObject({
      chainTxHash: "a".repeat(64),
      chainRecordedAt: expect.any(Date),
    });

    await expect(service.record(ticketId)).resolves.toBe("already_recorded");
    expect(contract.checkIn).toHaveBeenCalledTimes(1);
    expect(contract.checkIn).toHaveBeenCalledWith(7);
    await expect(
      ownerPrisma.ticketCheckIn.findUniqueOrThrow({ where: { ticketId } }),
    ).resolves.toEqual(recorded);
  });

  it("leaves the entry standing and pending when the network fails", async () => {
    const ticketId = await enteredTicket();
    contract.checkIn.mockRejectedValueOnce(new Error("rpc timeout"));

    await expect(service.record(ticketId)).rejects.toThrow("rpc timeout");
    await expect(
      ownerPrisma.ticketCheckIn.findUniqueOrThrow({ where: { ticketId } }),
    ).resolves.toMatchObject({ chainTxHash: null, chainRecordedAt: null });

    await expect(service.record(ticketId)).resolves.toBe("recorded");
  });

  it("runs on a role that only fills in the chain columns, once", async () => {
    const ticketId = await enteredTicket();
    const chainRecordedAt = new Date();

    await expect(
      workerPrisma.ticketCheckIn.updateMany({ data: { checkedInAt: new Date(0) } }),
    ).rejects.toThrow(/permission denied/);
    await expect(workerPrisma.ticketCheckIn.deleteMany()).rejects.toThrow(/permission denied/);

    await service.record(ticketId);
    await expect(
      workerPrisma.ticketCheckIn.updateMany({ data: { chainTxHash: null, chainRecordedAt } }),
    ).resolves.toEqual({ count: 0 });
  });
});
