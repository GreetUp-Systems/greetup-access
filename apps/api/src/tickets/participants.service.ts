import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { z } from "zod";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { doorState, eventDoor } from "../events/event-door";
import { holderName } from "../holders/holders.types";
import { UsersRepository } from "../users/users.repository";
import { atProducerEvent } from "./at-producer-event";
import { participantsCsv } from "./participants-csv";
import { ParticipantsRepository, type ParticipantsScope } from "./participants.repository";
import { participantsFilterSchema, participantsSearchSchema } from "./participants.schemas";
import {
  type ParticipantPosition,
  type ParticipantRecord,
  type ParticipantsView,
  type ParticipantView,
} from "./participants.types";
import { ticketCode } from "./ticket-code";

const cursorSchema = z.object({ sortName: z.string(), ticketId: z.string().uuid() }).strict();

function writeCursor({ sortName, ticketId }: ParticipantPosition): string {
  return Buffer.from(JSON.stringify({ sortName, ticketId })).toString("base64url");
}

function readCursor(cursor: string): ParticipantPosition | null {
  try {
    const result = cursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")),
    );
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Who goes to an event (SPEC-012): the list, its search and the spreadsheet. */
@Injectable()
export class ParticipantsService {
  private readonly logger = new Logger(ParticipantsService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly participants: ParticipantsRepository,
  ) {}

  async search(
    principal: AuthenticatedPrincipal,
    eventId: string,
    body: unknown,
  ): Promise<ParticipantsView> {
    const { cursor, limit, ...filter } = this.parse(participantsSearchSchema, body);
    const after = cursor === undefined ? null : readCursor(cursor);
    if (cursor !== undefined && after === null) {
      throw this.invalidFilter();
    }
    return this.atEvent(principal, eventId, async (scope) => {
      const ticketTypes = await scope.ticketTypes();
      const counts = await scope.counts(filter);
      // One more than the page says whether there is another.
      const found = await scope.list(filter, { after, limit: limit + 1 });
      const page = found.slice(0, limit);
      const last = page.at(-1);
      const door = eventDoor(scope.event);
      return {
        door: door === null ? null : doorState(door, new Date()),
        total: ticketTypes.reduce((sum, { sold }) => sum + sold, 0),
        ticketTypes,
        counts,
        items: page.map((participant) => this.toView(participant)),
        nextCursor: found.length > limit && last !== undefined ? writeCursor(last) : null,
      };
    });
  }

  async export(
    principal: AuthenticatedPrincipal,
    eventId: string,
    body: unknown,
  ): Promise<{ filename: string; csv: string }> {
    const filter = this.parse(participantsFilterSchema, body);
    return this.atEvent(principal, eventId, async (scope) => {
      const participants = await scope.list(filter);
      this.logger.log(`Participants of event ${eventId} exported: ${participants.length} lines.`);
      return {
        filename: `participantes-${scope.event.slug}.csv`,
        csv: participantsCsv(participants, { withDocument: scope.event.requiresHolderDocument }),
      };
    });
  }

  private toView(participant: ParticipantRecord): ParticipantView {
    const { firstName, lastName, tokenId } = participant;
    return {
      ticketId: participant.ticketId,
      code: tokenId === null ? null : ticketCode(tokenId),
      ticketType: participant.ticketType,
      holderName:
        firstName === null || lastName === null ? null : holderName({ firstName, lastName }),
      email: participant.email,
      documentMasked: participant.documentMasked,
      purchasedAt: participant.purchasedAt.toISOString(),
      checkedInAt: participant.checkedInAt?.toISOString() ?? null,
    };
  }

  private parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.output<T> {
    const result = schema.safeParse(body ?? {});
    if (!result.success) {
      throw this.invalidFilter();
    }
    return result.data as z.output<T>;
  }

  private invalidFilter(): BadRequestException {
    return new BadRequestException({
      code: "invalid_participants_filter",
      message: "The filter of the participants is not valid.",
    });
  }

  private atEvent<T>(
    principal: AuthenticatedPrincipal,
    eventId: string,
    operation: (scope: ParticipantsScope) => Promise<T>,
  ): Promise<T> {
    return atProducerEvent(this.users, principal, (userId) =>
      this.participants.withEvent(userId, eventId, operation),
    );
  }
}
