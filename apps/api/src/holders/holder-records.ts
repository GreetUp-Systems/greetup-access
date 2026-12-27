import { randomUUID } from "node:crypto";

import { type Prisma } from "@access/database";

import { type HolderInput } from "./holders.types";

/** The CPF of these places of the order already belongs to another ticket (SPEC-019 T5). */
export class HolderDocumentRepeatedError extends Error {
  constructor(readonly positions: number[]) {
    super("holder_document_repeated");
    this.name = "HolderDocumentRepeatedError";
  }
}

/** The holder of now; the others are history. */
export const currentHolders = {
  where: { replacedAt: null },
  orderBy: { position: "asc" },
  select: {
    id: true,
    position: true,
    firstName: true,
    lastName: true,
    email: true,
    document: true,
  },
} satisfies Prisma.TicketHolderFindManyArgs;

/**
 * Reading a ticket at the door and changing its holder take turns, so an entry and a change never
 * both happen (SPEC-019 §8). Held until the transaction ends.
 */
export async function lockTicketHolder(
  transaction: Prisma.TransactionClient,
  ticketId: string,
): Promise<void> {
  await transaction.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtextextended(${`ticket-holder:${ticketId}`}, 0))
  `;
}

/**
 * Whoever writes holders keeps the event's choice about the CPF still until the end; the producer
 * who turns it off waits for them, so no CPF is stored after the erasing.
 */
export async function lockHolderDocuments(
  transaction: Prisma.TransactionClient,
  eventId: string,
  mode: "write_holders" | "change_choice",
): Promise<void> {
  const key = `holder-documents:${eventId}`;
  if (mode === "write_holders") {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${key}, 0))`;
  } else {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }
}

/**
 * Stores current holders. A repeated CPF is skipped by the database instead of failing there: the
 * error of a unique index would write the number in the database's log.
 */
export async function insertHolders(
  transaction: Prisma.TransactionClient,
  order: { purchaseId: string; eventId: string },
  holders: Array<HolderInput & { position: number; ticketId?: string }>,
): Promise<void> {
  const documents = holders.flatMap(({ document }) => (document === null ? [] : [document]));
  if (documents.length > 0) {
    await transaction.$executeRaw`
      SELECT "release_lapsed_holder_documents"(${order.eventId}::uuid, ${documents}::text[])
    `;
  }
  // In the order of the CPFs, so two orders with the same ones wait for each other instead of locking.
  const rows = holders
    .map((holder) => ({ id: randomUUID(), ...order, ...holder }))
    .sort((left, right) => (left.document ?? "").localeCompare(right.document ?? ""));
  const inserted = await transaction.ticketHolder.createMany({ data: rows, skipDuplicates: true });
  if (inserted.count === rows.length) {
    return;
  }
  const stored = await transaction.ticketHolder.findMany({
    where: { id: { in: rows.map(({ id }) => id) } },
    select: { id: true },
  });
  const storedIds = new Set(stored.map(({ id }) => id));
  throw new HolderDocumentRepeatedError(
    rows
      .filter(({ id }) => !storedIds.has(id))
      .map(({ position }) => position)
      .sort((left, right) => left - right),
  );
}
