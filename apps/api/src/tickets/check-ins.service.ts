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
import { UsersRepository } from "../users/users.repository";
import {
  CheckInsRepository,
  type EntryEventRecord,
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

      const ticket = await this.readTicket(scope, input);
      if (ticket === null) {
        return { result: "invalid" };
      }
      if (ticket.eventId !== eventId) {
        return {
          result: "other_event",
          ticket: this.toReadTicket(ticket),
          eventName: ticket.event.name,
        };
      }

      const { admitted, checkedInAt } = await scope.admit({
        ticketId: ticket.id,
        attemptId: input.attemptId,
        method: "qrToken" in input ? "QR" : "CODE",
        checkedInAt: now,
      });
      const used = { ticket: this.toReadTicket(ticket), checkedInAt: checkedInAt.toISOString() };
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
      const holder = await scope.findHolder(ticket.id);
      return {
        ...this.toReadTicket(ticket),
        holderEmailMasked: maskEmail(holder.email),
        checkedInAt: holder.checkedInAt?.toISOString() ?? null,
      };
    });
  }

  // The signature is checked before anything about the ticket is told, so a forged token never
  // reveals that a ticket exists.
  private async readTicket(
    scope: EntryScope,
    input: CheckInInput,
  ): Promise<EntryTicketRecord | null> {
    if ("code" in input) {
      const tokenId = parseTicketCode(input.code);
      return tokenId === null ? null : scope.findTicket({ tokenId });
    }
    const parsed = this.qr.parse(input.qrToken);
    const ticket = parsed === null ? null : await scope.findTicket({ id: parsed.ticketId });
    return ticket !== null && this.qr.verify(input.qrToken, ticket.ownerUserId) ? ticket : null;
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

  private toReadTicket(ticket: EntryTicketRecord): ReadTicketView {
    return { code: ticketCode(ticket.tokenId), ticketType: ticket.ticketType.name };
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
