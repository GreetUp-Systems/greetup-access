import { randomUUID } from "node:crypto";

import { Prisma, TenantContextService } from "@access/database";
import { Injectable } from "@nestjs/common";

import { lockTicketHolder } from "../holders/holder-records";
import { EventNotFoundError } from "../events/events.repository";
import { recentEntriesLimit } from "./check-ins.types";

const eventSelect = {
  id: true,
  status: true,
  startsAt: true,
  endsAt: true,
} satisfies Prisma.EventSelect;

const ticketSelect = {
  id: true,
  eventId: true,
  ownerUserId: true,
  tokenId: true,
  event: { select: { name: true } },
  ticketType: { select: { name: true } },
} satisfies Prisma.TicketSelect;

export type EntryEventRecord = Prisma.EventGetPayload<{ select: typeof eventSelect }>;
export type EntryTicketRecord = Prisma.TicketGetPayload<{ select: typeof ticketSelect }> & {
  tokenId: number;
};

/** What the door may know of a holder: event_ticket_holders() never returns a whole CPF. */
export interface EntryHolderRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  documentMasked: string | null;
}

interface EntryHolderRow {
  holder_ticket_id: string;
  holder_id: string;
  holder_first_name: string;
  holder_last_name: string;
  holder_email: string;
  holder_document_masked: string | null;
}

export interface TicketTypeEntriesRecord {
  id: string;
  name: string;
  sold: number;
  entered: number;
}

export interface EntriesRecord {
  ticketTypes: TicketTypeEntriesRecord[];
  firstEntryAt: Date | null;
  lastEntryAt: Date | null;
  recent: Array<{
    tokenId: number;
    ticketTypeName: string;
    holder: EntryHolderRecord | null;
    checkedInAt: Date;
  }>;
}

export interface NewCheckIn {
  ticketId: string;
  attemptId: string;
  method: "QR" | "CODE";
  checkedInAt: Date;
}

export interface EntryScope {
  readonly event: EntryEventRecord;
  /** An issued ticket of this producer, whatever the event; null for anyone else's. */
  findTicket(by: { id: string } | { tokenId: number }): Promise<EntryTicketRecord | null>;
  /** The current holder, who cannot change again before this reading ends. */
  holdHolder(ticketId: string): Promise<EntryHolderRecord | null>;
  /** `admitted` is false when another reading had already used the ticket. */
  admit(input: NewCheckIn): Promise<{ admitted: boolean; checkedInAt: Date }>;
  findBuyer(ticketId: string): Promise<{ email: string; checkedInAt: Date | null }>;
  countEntered(): Promise<number>;
  entries(): Promise<EntriesRecord>;
}

/**
 * The door runs in the producer's context. The same user may also see tickets they bought from
 * others in it, so every query names the producer too.
 */
@Injectable()
export class CheckInsRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  withEvent<T>(
    userId: string,
    eventId: string,
    operation: (scope: EntryScope) => Promise<T>,
  ): Promise<T> {
    return this.tenantContext.withProducerContext(userId, async (transaction, producerId) => {
      const event = await transaction.event.findFirst({
        where: { id: eventId, producerId },
        select: eventSelect,
      });
      if (event === null) {
        throw new EventNotFoundError();
      }
      return operation(this.scopeFor(transaction, producerId, event));
    });
  }

  private async holders(
    transaction: Prisma.TransactionClient,
    ticketIds: string[],
  ): Promise<Map<string, EntryHolderRecord>> {
    const rows = await transaction.$queryRaw<EntryHolderRow[]>`
      SELECT * FROM "event_ticket_holders"(${ticketIds}::uuid[])
    `;
    return new Map(
      rows.map((row) => [
        row.holder_ticket_id,
        {
          id: row.holder_id,
          firstName: row.holder_first_name,
          lastName: row.holder_last_name,
          email: row.holder_email,
          documentMasked: row.holder_document_masked,
        },
      ]),
    );
  }

  private scopeFor(
    transaction: Prisma.TransactionClient,
    producerId: string,
    event: EntryEventRecord,
  ): EntryScope {
    const eventId = event.id;

    return {
      event,
      findTicket: async (by) => {
        const ticket = await transaction.ticket.findFirst({
          where: { ...by, producerId, status: "ISSUED" },
          select: ticketSelect,
        });
        return ticket === null || ticket.tokenId === null
          ? null
          : { ...ticket, tokenId: ticket.tokenId };
      },
      holdHolder: async (ticketId) => {
        await lockTicketHolder(transaction, ticketId);
        return (await this.holders(transaction, [ticketId])).get(ticketId) ?? null;
      },
      // The unique ticket_id decides between concurrent readings; the entry and its event are
      // written in one transaction (D-14).
      admit: async ({ ticketId, attemptId, method, checkedInAt }) => {
        const checkInId = randomUUID();
        const inserted = await transaction.ticketCheckIn.createMany({
          data: [{ id: checkInId, ticketId, eventId, producerId, attemptId, method, checkedInAt }],
          skipDuplicates: true,
        });
        if (inserted.count === 0) {
          const existing = await transaction.ticketCheckIn.findUniqueOrThrow({
            where: { ticketId },
            select: { attemptId: true, checkedInAt: true },
          });
          return {
            admitted: existing.attemptId === attemptId,
            checkedInAt: existing.checkedInAt,
          };
        }
        await transaction.outboxEvent.createMany({
          data: [
            {
              deduplicationKey: `ticket:${ticketId}:checked_in:v1`,
              aggregateType: "ticket",
              aggregateId: ticketId,
              eventType: "checkin.registered",
              payload: { ticketId, checkInId },
            },
          ],
          skipDuplicates: true,
        });
        return { admitted: true, checkedInAt };
      },
      findBuyer: async (ticketId) => {
        const ticket = await transaction.ticket.findFirstOrThrow({
          where: { id: ticketId, producerId },
          select: {
            owner: { select: { email: true } },
            checkIn: { select: { checkedInAt: true } },
          },
        });
        return { email: ticket.owner.email, checkedInAt: ticket.checkIn?.checkedInAt ?? null };
      },
      countEntered: () => transaction.ticketCheckIn.count({ where: { eventId, producerId } }),
      entries: async () => {
        const ticketTypes = await transaction.$queryRaw<
          Array<{ id: string; name: string; sold: bigint; entered: bigint }>
        >`
          SELECT "ticket_types"."id", "ticket_types"."name",
            COUNT("tickets"."id") AS "sold",
            COUNT("ticket_check_ins"."id") AS "entered"
          FROM "ticket_types"
          LEFT JOIN "tickets"
            ON "tickets"."ticket_type_id" = "ticket_types"."id"
            AND "tickets"."event_id" = "ticket_types"."event_id"
          LEFT JOIN "ticket_check_ins" ON "ticket_check_ins"."ticket_id" = "tickets"."id"
          WHERE "ticket_types"."event_id" = ${eventId}::uuid
            AND "ticket_types"."producer_id" = ${producerId}::uuid
          GROUP BY "ticket_types"."id"
          ORDER BY "ticket_types"."created_at", "ticket_types"."id"
        `;
        const range = await transaction.ticketCheckIn.aggregate({
          where: { eventId, producerId },
          _min: { checkedInAt: true },
          _max: { checkedInAt: true },
        });
        const recent = await transaction.ticketCheckIn.findMany({
          where: { eventId, producerId },
          select: {
            checkedInAt: true,
            ticketId: true,
            ticket: { select: { tokenId: true, ticketType: { select: { name: true } } } },
          },
          orderBy: [{ checkedInAt: "desc" }, { id: "desc" }],
          take: recentEntriesLimit,
        });
        const holders = await this.holders(
          transaction,
          recent.map((entry) => entry.ticketId),
        );
        return {
          ticketTypes: ticketTypes.map((row) => ({
            id: row.id,
            name: row.name,
            sold: Number(row.sold),
            entered: Number(row.entered),
          })),
          firstEntryAt: range._min.checkedInAt,
          lastEntryAt: range._max.checkedInAt,
          recent: recent.map((entry) => ({
            // Only an issued ticket enters, and issuing sets its token.
            tokenId: entry.ticket.tokenId!,
            ticketTypeName: entry.ticket.ticketType.name,
            holder: holders.get(entry.ticketId) ?? null,
            checkedInAt: entry.checkedInAt,
          })),
        };
      },
    };
  }
}
