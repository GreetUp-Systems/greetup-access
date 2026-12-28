import type { AdmittedTicket, EventEntry } from "../api/entry";
import type { ProducerEvent } from "../api/producer";
import { formatDayMonth, formatHour, formatNearDay, formatShortDayMonth } from "../format";

export const entryRoot = "/producer/entry";
export const doorPath = (eventId: string): string => `${entryRoot}/${eventId}`;
export const readerPath = (eventId: string): string => `${doorPath(eventId)}/scan`;

/** /producer/entry, /producer/entry/:id and /producer/entry/:id/scan (SPEC-009 §8). */
export function entryRoute(pathname: string): { eventId: string | null; reading: boolean } {
  const [eventId = null, action] = pathname
    .replace(/\/+$/, "")
    .slice(entryRoot.length + 1)
    .split("/")
    .filter((part) => part !== "");
  return { eventId, reading: eventId !== null && action === "scan" };
}

export type EventWithDoor = ProducerEvent & { door: NonNullable<ProducerEvent["door"]> };
export type DoorMoment = "not_open" | "open" | "closed";

export function hasDoor(event: ProducerEvent): event is EventWithDoor {
  return event.door !== null;
}

export function doorMoment({ door }: EventWithDoor, now: Date): DoorMoment {
  if (now.getTime() < Date.parse(door.opensAt)) {
    return "not_open";
  }
  return now.getTime() < Date.parse(door.closesAt) ? "open" : "closed";
}

export type EntryChoice =
  | { kind: "event"; event: EventWithDoor }
  /** More than one door open at once: the producer says which. */
  | { kind: "choose"; events: EventWithDoor[] }
  | { kind: "none" };

/**
 * What Entrada opens on: the event with its door open; without one, the next to open; without a
 * next, the last that closed (SPEC-009 §8).
 */
export function entryChoice(events: readonly ProducerEvent[], now: Date): EntryChoice {
  const doors = events
    .filter(hasDoor)
    .map((event) => ({ event, moment: doorMoment(event, now) }))
    .sort((a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt));
  const at = (moment: DoorMoment): EventWithDoor[] =>
    doors.filter((door) => door.moment === moment).map((door) => door.event);
  const open = at("open");
  if (open.length > 1) {
    return { kind: "choose", events: open };
  }
  const event = open[0] ?? at("not_open")[0] ?? at("closed").at(-1);
  return event === undefined ? { kind: "none" } : { kind: "event", event };
}

/**
 * The event receiving people now, for the Painel (SPEC-009 §9): its door is open and it has not ended.
 * Of more than one, the first to start.
 */
export function receivingEvent(events: readonly ProducerEvent[], now: Date): EventWithDoor | null {
  return (
    events
      .filter(hasDoor)
      .filter(
        (event) =>
          doorMoment(event, now) === "open" &&
          (event.endsAt === null || Date.parse(event.endsAt) > now.getTime()),
      )
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null
  );
}

/** "Hoje, 21h · Casa Fluida", under the event's name. */
export function eventWhenAndWhere(
  event: Pick<ProducerEvent, "startsAt" | "venueName">,
  now: Date,
): string {
  const when = `${formatNearDay(event.startsAt, now)}, ${formatHour(event.startsAt)}`;
  return event.venueName === null || event.venueName === "" ? when : `${when} · ${event.venueName}`;
}

/** Before the door opens: what goes in the arch, and the sentence that explains it. */
export function doorOpening(
  { door }: EventWithDoor,
  now: Date,
): { reading: string; caption: string; sentence: string } {
  const hour = formatHour(door.opensAt);
  const today = formatNearDay(door.opensAt, now) === "Hoje";
  return {
    reading: hour,
    caption: today ? "a porta abre" : `abre em ${formatShortDayMonth(door.opensAt)}`,
    sentence: `Você começa a ler os ingressos ${
      today ? "hoje" : `em ${formatDayMonth(door.opensAt)}`
    } às ${hour}, 12 horas antes do evento.`,
  };
}

export const enteredPercent = ({ sold, entered }: { sold: number; entered: number }): number =>
  sold <= 0 ? 0 : Math.min(100, (entered / sold) * 100);

/** The numbers with who has just gone in, before the next reading of the API says the same. */
export function withAdmitted(
  entry: EventEntry,
  { ticket, checkedInAt, entered }: Omit<AdmittedTicket, "result">,
): EventEntry {
  if (entry.recent.some((row) => row.code === ticket.code)) {
    return entry;
  }
  return {
    ...entry,
    entered: Math.max(entered, entry.entered),
    ticketTypes: entry.ticketTypes.map((type) =>
      type.name === ticket.ticketType ? { ...type, entered: type.entered + 1 } : type,
    ),
    firstEntryAt: entry.firstEntryAt ?? checkedInAt,
    lastEntryAt: checkedInAt,
    recent: [
      {
        code: ticket.code,
        ticketType: ticket.ticketType,
        holderName: ticket.holderName,
        checkedInAt,
      },
      ...entry.recent,
    ],
  };
}

/** The codes that were not in the last reading: they stand out for a moment. */
export function arrivedCodes(before: EventEntry | null, after: EventEntry): string[] {
  if (before === null) {
    return [];
  }
  const known = new Set(before.recent.map((row) => row.code));
  return after.recent.map((row) => row.code).filter((code) => !known.has(code));
}
