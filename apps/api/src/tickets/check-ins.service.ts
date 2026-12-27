import { ProducerContextNotFoundError } from "@access/database";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { type DoorState, doorState, type EventDoor, eventDoor } from "../events/event-door";
import { EventNotFoundError } from "../events/events.repository";
import { holderName } from "../holders/holders.types";
import { UsersRepository } from "../users/users.repository";
import {
  CheckInsRepository,
  type EntryEventRecord,
  type EntryHolderRecord,
  type EntryScope,
  type EntryTicketRecord,
} from "./check-ins.repository";
import { type CheckInInput, checkInSchema } from "./check-ins.schemas";
import {
  type CheckInResultView,
  type EntryDoorView,
  type EntryTicketView,
  type EventEntryView,
  type ReadTicketView,
} from "./check-ins.types";
import { maskEmail } from "./mask-email";
import { parseTicketCode, ticketCode } from "./ticket-code";
import { TicketQrService } from "./ticket-qr.service";

/** The entry at the event (SPEC-009): the database decides, the chain records it afterwards. */
@Injectable()
export class CheckInsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly checkIns: CheckInsRepository,
    private readonly qr: TicketQrService,
  ) {}

  async entry(principal: AuthenticatedPrincipal, eventId: string): Promise<EventEntryView> {
    return this.atEvent(principal, eventId, async (scope) => {
      const door = eventDoor(scope.event);
      const entries = await scope.entries();
      const total = (key: "sold" | "entered"): number =>
        entries.ticketTypes.reduce((sum, ticketType) => sum + ticketType[key], 0);
      return {
        door: door === null ? null : this.toDoorView(door, doorState(door, new Date())),
        sold: total("sold"),
        entered: total("entered"),
        ticketTypes: entries.ticketTypes,
        firstEntryAt: entries.firstEntryAt?.toISOString() ?? null,
        lastEntryAt: entries.lastEntryAt?.toISOString() ?? null,
        recent: entries.recent.map((entry) => ({
          code: ticketCode(entry.tokenId),
          ticketType: entry.ticketTypeName,
          holderName: entry.holder === null ? null : holderName(entry.holder),
          checkedInAt: entry.checkedInAt.toISOString(),
        })),
      };
    });
  }

  async checkIn(
    principal: AuthenticatedPrincipal,
    eventId: string,
    body: unknown,
  ): Promise<CheckInResultView> {
    const input = this.parse(body);
    return this.atEvent(principal, eventId, async (scope) => {
      const now = new Date();
      this.assertDoorOpen(scope.event, now);

      const read = await this.readTicket(scope, input);
      if (read === null) {
        return { result: "invalid" };
      }
      const { ticket, holder } = read;
      if (ticket.eventId !== eventId) {
        return {
          result: "other_event",
          ticket: this.toReadTicket(ticket, holder),
          eventName: ticket.event.name,
        };
      }

      const { admitted, checkedInAt } = await scope.admit({
        ticketId: ticket.id,
        attemptId: input.attemptId,
        method: "qrToken" in input ? "QR" : "CODE",
        checkedInAt: now,
      });
      const used = {
        ticket: this.toReadTicket(ticket, holder),
        checkedInAt: checkedInAt.toISOString(),
      };
      return admitted
        ? { result: "admitted", ...used, entered: await scope.countEntered() }
        : { result: "already_used", ...used };
    });
  }

  async findTicket(
    principal: AuthenticatedPrincipal,
    eventId: string,
    code: string,
  ): Promise<EntryTicketView> {
    return this.atEvent(principal, eventId, async (scope) => {
      this.assertDoorOpen(scope.event, new Date());
      const tokenId = parseTicketCode(code);
      const ticket = tokenId === null ? null : await scope.findTicket({ tokenId });
      if (ticket === null || ticket.eventId !== eventId) {
        throw new NotFoundException({
          code: "ticket_not_found",
          message: "The event has no ticket with this code.",
        });
      }
      const holder = await scope.holdHolder(ticket.id);
      const buyer = await scope.findBuyer(ticket.id);
      return {
        ...this.toReadTicket(ticket, holder),
        holderEmailMasked: maskEmail(holder?.email ?? buyer.email),
        checkedInAt: buyer.checkedInAt?.toISOString() ?? null,
      };
    });
  }

  // The signature is checked before anything about the ticket is told, so a forged token never
  // reveals that a ticket exists. The holder is held first: a QR Code replaced by a change of holder
  // is refused even when both arrive together (SPEC-019 §8).
  private async readTicket(
    scope: EntryScope,
    input: CheckInInput,
  ): Promise<{ ticket: EntryTicketRecord; holder: EntryHolderRecord | null } | null> {
    if ("code" in input) {
      const tokenId = parseTicketCode(input.code);
      const ticket = tokenId === null ? null : await scope.findTicket({ tokenId });
      return ticket === null ? null : { ticket, holder: await scope.holdHolder(ticket.id) };
    }
    const parsed = this.qr.parse(input.qrToken);
    const ticket = parsed === null ? null : await scope.findTicket({ id: parsed.ticketId });
    if (ticket === null) {
      return null;
    }
    const holder = await scope.holdHolder(ticket.id);
    return this.qr.verify(input.qrToken, ticket.ownerUserId, holder?.id ?? null)
      ? { ticket, holder }
      : null;
  }

  private assertDoorOpen(event: EntryEventRecord, now: Date): void {
    const door = eventDoor(event);
    if (door === null) {
      throw new ConflictException({
        code: "event_without_door",
        message: "Only a published event receives people.",
      });
    }
    const state = doorState(door, now);
    if (state !== "open") {
      const { opensAt, closesAt } = this.toDoorView(door, state);
      throw new ConflictException({
        code: state === "not_open" ? "door_not_open" : "door_closed",
        message: "Tickets are read only while the door is open.",
        opensAt,
        closesAt,
      });
    }
  }

  private toDoorView(door: EventDoor, state: DoorState): EntryDoorView {
    return {
      state,
      opensAt: door.opensAt.toISOString(),
      closesAt: door.closesAt.toISOString(),
    };
  }

  private toReadTicket(
    ticket: EntryTicketRecord,
    holder: EntryHolderRecord | null,
  ): ReadTicketView {
    return {
      code: ticketCode(ticket.tokenId),
      ticketType: ticket.ticketType.name,
      holderName: holder === null ? null : holderName(holder),
      holderDocumentMasked: holder?.documentMasked ?? null,
    };
  }

  private parse(body: unknown): CheckInInput {
    const result = checkInSchema.safeParse(body);
    if (!result.success) {
      throw new BadRequestException({
        code: "invalid_check_in",
        message: "Send an attemptId and either a qrToken or a code.",
      });
    }
    return result.data;
  }

  private async atEvent<T>(
    principal: AuthenticatedPrincipal,
    eventId: string,
    operation: (scope: EntryScope) => Promise<T>,
  ): Promise<T> {
    const user = await this.users.findByPrivyUserId(principal.privyUserId);
    if (user === null || user.wallet === null) {
      throw new NotFoundException({
        code: "account_not_bootstrapped",
        message: "The authenticated account has not been bootstrapped.",
      });
    }
    try {
      return await this.checkIns.withEvent(user.id, eventId, operation);
    } catch (error) {
      if (error instanceof ProducerContextNotFoundError) {
        throw new NotFoundException({
          code: "producer_not_found",
          message: "The authenticated account does not have a producer profile.",
        });
      }
      if (error instanceof EventNotFoundError) {
        throw new NotFoundException({
          code: "event_not_found",
          message: "The event does not exist.",
        });
      }
      throw error;
    }
  }
}
