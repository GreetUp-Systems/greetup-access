import { Prisma, TenantContextService } from "@access/database";
import { Injectable } from "@nestjs/common";

import {
  currentHolders,
  insertHolders,
  lockHolderDocuments,
  lockTicketHolder,
} from "../holders/holder-records";
import { type HolderInput } from "../holders/holders.types";

const ticketInclude = {
  event: {
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      startsAt: true,
      endsAt: true,
      venueName: true,
      address: true,
      coverKey: true,
      requiresHolderDocument: true,
      city: { select: { ibgeCode: true, name: true, uf: true } },
    },
  },
  ticketType: { select: { id: true, name: true } },
  holders: currentHolders,
  checkIn: { select: { checkedInAt: true } },
} satisfies Prisma.TicketInclude;

export type OwnedTicketRecord = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

/** Why a ticket's holder cannot change (SPEC-019 T8). */
export class HolderChangeRefusedError extends Error {
  constructor(readonly reason: "already_used" | "without_holder") {
    super(`holder_change_${reason}`);
    this.name = "HolderChangeRefusedError";
  }
}

/** No pagination in the MVP; the list is capped (SPEC-008 §5). */
export const ownedTicketsLimit = 200;

@Injectable()
export class TicketsRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  listOwned(userId: string): Promise<OwnedTicketRecord[]> {
    return this.tenantContext.withUserContext(userId, (transaction) =>
      transaction.ticket.findMany({
        where: { ownerUserId: userId },
        include: ticketInclude,
        orderBy: [{ event: { startsAt: "asc" } }, { issuedAt: "asc" }, { createdAt: "asc" }],
        take: ownedTicketsLimit,
      }),
    );
  }

  findOwned(userId: string, ticketId: string): Promise<OwnedTicketRecord | null> {
    return this.tenantContext.withUserContext(userId, (transaction) =>
      transaction.ticket.findFirst({
        where: { id: ticketId, ownerUserId: userId },
        include: ticketInclude,
      }),
    );
  }
  /**
   * Ends the current holder and starts another in one transaction, taking turns with the reading at
   * the door. The same data again changes nothing, so a repeated request keeps the QR Code it got.
   */
  changeHolder(
    userId: string,
    ticketId: string,
    read: (ticket: OwnedTicketRecord) => HolderInput,
  ): Promise<OwnedTicketRecord | null> {
    const owned = {
      where: { id: ticketId, ownerUserId: userId },
      include: ticketInclude,
    } satisfies Prisma.TicketFindFirstArgs;
    return this.tenantContext.withUserContext(userId, async (transaction) => {
      await lockTicketHolder(transaction, ticketId);
      const found = await transaction.ticket.findFirst(owned);
      if (found === null) {
        return null;
      }
      await lockHolderDocuments(transaction, found.eventId, "write_holders");
      const ticket = await transaction.ticket.findFirstOrThrow(owned);
      const current = ticket.holders[0];
      if (ticket.checkIn !== null) {
        throw new HolderChangeRefusedError("already_used");
      }
      if (current === undefined) {
        throw new HolderChangeRefusedError("without_holder");
      }
      const next = read(ticket);
      if (
        next.firstName === current.firstName &&
        next.lastName === current.lastName &&
        next.email === current.email &&
        next.document === current.document
      ) {
        return ticket;
      }
      await transaction.ticketHolder.updateMany({
        where: { id: current.id, replacedAt: null },
        data: { replacedAt: new Date() },
      });
      await insertHolders(transaction, { purchaseId: ticket.purchaseId, eventId: ticket.eventId }, [
        { ...next, position: current.position, ticketId },
      ]);
      return transaction.ticket.findFirstOrThrow(owned);
    });
  }
}
