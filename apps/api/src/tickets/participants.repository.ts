import { Prisma, TenantContextService } from "@access/database";
import { Injectable } from "@nestjs/common";

import { EventNotFoundError } from "../events/events.repository";
import { type ParticipantsFilter } from "./participants.schemas";
import { type ParticipantPosition, type ParticipantRecord } from "./participants.types";

const eventSelect = {
  id: true,
  slug: true,
  status: true,
  startsAt: true,
  endsAt: true,
  requiresHolderDocument: true,
} satisfies Prisma.EventSelect;

export type ParticipantsEventRecord = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

export interface ParticipantsScope {
  readonly event: ParticipantsEventRecord;
  ticketTypes(): Promise<Array<{ id: string; name: string; sold: number }>>;
  counts(filter: ParticipantsFilter): Promise<{ all: number; entered: number }>;
  list(
    filter: ParticipantsFilter,
    page?: { after: ParticipantPosition | null; limit: number },
  ): Promise<ParticipantRecord[]>;
}

/** The words of a search, ready for LIKE: `%` and `_` are what the person typed, not wildcards. */
export function searchPatterns(query: string | undefined): string[] {
  return (query ?? "")
    .split(/\s+/)
    .filter((word) => word !== "")
    .map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`);
}

/**
 * Who has a ticket of an event (SPEC-012), in the producer's context. As at the door, the same user may
 * also see tickets they bought from others, so the producer is named too; and the holders come from
 * event_ticket_holders(), which never returns a whole CPF.
 */
@Injectable()
export class ParticipantsRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  withEvent<T>(
    userId: string,
    eventId: string,
    operation: (scope: ParticipantsScope) => Promise<T>,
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

  private scopeFor(
    transaction: Prisma.TransactionClient,
    producerId: string,
    event: ParticipantsEventRecord,
  ): ParticipantsScope {
    const participants = Prisma.sql`
      WITH "sold" AS (
        SELECT "id", "token_id", "ticket_type_id", "purchase_id", "owner_user_id"
        FROM "tickets"
        WHERE "event_id" = ${event.id}::uuid AND "producer_id" = ${producerId}::uuid
      ),
      "participants" AS (
        SELECT
          "sold"."id" AS "ticketId",
          "sold"."token_id" AS "tokenId",
          "sold"."ticket_type_id" AS "ticketTypeId",
          "ticket_types"."name" AS "ticketType",
          "holders"."holder_first_name" AS "firstName",
          "holders"."holder_last_name" AS "lastName",
          COALESCE("holders"."holder_email", "users"."email") AS "email",
          "holders"."holder_document_masked" AS "documentMasked",
          "purchases"."created_at" AS "purchasedAt",
          "ticket_check_ins"."checked_in_at" AS "checkedInAt",
          -- A tilde comes after every letter: who has no holder goes to the end.
          lower(unaccent(COALESCE(
            "holders"."holder_first_name" || ' ' || "holders"."holder_last_name",
            '~' || "users"."email"
          ))) COLLATE "C" AS "sortName"
        FROM "sold"
        JOIN "ticket_types" ON "ticket_types"."id" = "sold"."ticket_type_id"
        JOIN "purchases" ON "purchases"."id" = "sold"."purchase_id"
        JOIN "users" ON "users"."id" = "sold"."owner_user_id"
        LEFT JOIN "event_ticket_holders"(ARRAY(SELECT "id" FROM "sold")) AS "holders"
          ON "holders"."holder_ticket_id" = "sold"."id"
        LEFT JOIN "ticket_check_ins" ON "ticket_check_ins"."ticket_id" = "sold"."id"
      )
    `;
    const matching = ({ query, ticketTypeId }: ParticipantsFilter): Prisma.Sql => {
      // The code as the person reads it: AX- and at least four digits (ticket-code.ts).
      const text = Prisma.sql`lower(unaccent(concat_ws(' ', "firstName", "lastName", "email",
        'AX-' || lpad("tokenId"::text, GREATEST(4, length("tokenId"::text)), '0'))))`;
      return Prisma.join(
        [
          Prisma.sql`TRUE`,
          ...searchPatterns(query).map(
            (pattern) => Prisma.sql`${text} LIKE lower(unaccent(${pattern}))`,
          ),
          ...(ticketTypeId === undefined
            ? []
            : [Prisma.sql`"ticketTypeId" = ${ticketTypeId}::uuid`]),
        ],
        " AND ",
      );
    };
    const entering = ({ entry }: ParticipantsFilter): Prisma.Sql =>
      entry === undefined
        ? Prisma.sql`TRUE`
        : entry === "entered"
          ? Prisma.sql`"checkedInAt" IS NOT NULL`
          : Prisma.sql`"checkedInAt" IS NULL`;

    return {
      event,
      ticketTypes: async () => {
        const rows = await transaction.$queryRaw<Array<{ id: string; name: string; sold: bigint }>>`
          SELECT "ticket_types"."id", "ticket_types"."name", COUNT("tickets"."id") AS "sold"
          FROM "ticket_types"
          LEFT JOIN "tickets"
            ON "tickets"."ticket_type_id" = "ticket_types"."id"
            AND "tickets"."event_id" = "ticket_types"."event_id"
          WHERE "ticket_types"."event_id" = ${event.id}::uuid
            AND "ticket_types"."producer_id" = ${producerId}::uuid
          GROUP BY "ticket_types"."id"
          ORDER BY "ticket_types"."created_at", "ticket_types"."id"
        `;
        return rows.map((row) => ({ ...row, sold: Number(row.sold) }));
      },
      counts: async (filter) => {
        const [row] = await transaction.$queryRaw<Array<{ all: bigint; entered: bigint }>>`
          ${participants}
          SELECT COUNT(*) AS "all", COUNT("checkedInAt") AS "entered"
          FROM "participants"
          WHERE ${matching(filter)}
        `;
        return { all: Number(row?.all ?? 0), entered: Number(row?.entered ?? 0) };
      },
      list: (filter, page) => {
        const after = page?.after ?? null;
        return transaction.$queryRaw<ParticipantRecord[]>`
          ${participants}
          SELECT "ticketId", "tokenId", "ticketType", "firstName", "lastName", "email",
            "documentMasked", "purchasedAt", "checkedInAt", "sortName"
          FROM "participants"
          WHERE ${matching(filter)} AND ${entering(filter)}
            AND ${
              after === null
                ? Prisma.sql`TRUE`
                : Prisma.sql`("sortName", "ticketId") > (${after.sortName}, ${after.ticketId}::uuid)`
            }
          ORDER BY "sortName", "ticketId"
          ${page === undefined ? Prisma.empty : Prisma.sql`LIMIT ${page.limit}`}
        `;
      },
    };
  }
}
