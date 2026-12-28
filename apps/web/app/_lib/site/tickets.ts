import type { TicketMoment } from "@access/ui/components/ticket-pass";

import type { TicketView } from "../api/tickets";
import { formatClock, formatDaysUntil, formatEventStart, formatShortDate } from "../format";
import { eventPlace, isOver } from "../producer/events";

type TicketEvent = TicketView["event"];

/** Próximos and Anteriores (SPEC-014 M2); Anteriores lives in the URL as `?aba=anteriores`. */
export type TicketsTab = "upcoming" | "past";

/** The tab of `?aba=`; anything else opens Próximos. */
export function ticketsTab(aba: string | string[] | undefined): TicketsTab {
  return aba === "anteriores" ? "past" : "upcoming";
}

export function ticketsHref(tab: TicketsTab): string {
  return tab === "past" ? "/me/tickets?aba=anteriores" : "/me/tickets";
}

/**
 * Anterior: the event was cancelled, or its end (without an end, its start) has passed, the rule
 * of the producer's Eventos tabs (SPEC-014 M2).
 */
export function isPastEvent(event: TicketEvent, now: Date): boolean {
  return event.status === "cancelled" || isOver(event, now);
}

/** The opened ticket goes back to its event's tab (SPEC-014 M8). */
export function backHref(event: TicketEvent, now: Date): string {
  return ticketsHref(isPastEvent(event, now) ? "past" : "upcoming");
}

export interface EventTickets {
  event: TicketEvent;
  /** By issuance, the ones still being issued last: the first is what the card opens (M1, M7). */
  tickets: TicketView[];
}

const issuance = (ticket: TicketView) =>
  ticket.issuedAt === null ? Number.POSITIVE_INFINITY : new Date(ticket.issuedAt).getTime();

/** One card per event (M1), its tickets by issuance; the API order breaks ties. */
export function groupByEvent(tickets: readonly TicketView[]): EventTickets[] {
  const groups = new Map<string, EventTickets>();
  for (const ticket of tickets) {
    const group = groups.get(ticket.event.id);
    if (group === undefined) {
      groups.set(ticket.event.id, { event: ticket.event, tickets: [ticket] });
    } else {
      group.tickets.push(ticket);
    }
  }
  for (const group of groups.values()) {
    group.tickets.sort((a, b) => issuance(a) - issuance(b));
  }
  return [...groups.values()];
}

const byStart = (a: EventTickets, b: EventTickets) =>
  new Date(a.event.startsAt).getTime() - new Date(b.event.startsAt).getTime();

/** Próximos from the soonest; Anteriores from the most recent (M2). */
export function splitByTab(
  groups: readonly EventTickets[],
  now: Date,
): Record<TicketsTab, EventTickets[]> {
  const tabs: Record<TicketsTab, EventTickets[]> = { upcoming: [], past: [] };
  for (const group of groups) {
    tabs[isPastEvent(group.event, now) ? "past" : "upcoming"].push(group);
  }
  tabs.upcoming.sort(byStart);
  tabs.past.sort((a, b) => byStart(b, a));
  return tabs;
}

/** "1 ingresso", "2 ingressos". */
export function ticketCount(count: number): string {
  return count === 1 ? "1 ingresso" : `${count} ingressos`;
}

/** The type's badge only when every ticket of the event is of that type (M1). */
export function sharedTicketType(tickets: readonly TicketView[]): string | null {
  const [first] = tickets;
  if (first === undefined) {
    return null;
  }
  return tickets.every((ticket) => ticket.ticketType.id === first.ticketType.id)
    ? first.ticketType.name
    : null;
}

/** The type under the count on the stub: "Pista", or how many there are of them. */
export function ticketTypes(tickets: readonly TicketView[]): string {
  const shared = sharedTicketType(tickets);
  if (shared !== null) {
    return shared;
  }
  return `${new Set(tickets.map((ticket) => ticket.ticketType.id)).size} tipos`;
}

/**
 * The countdown of an upcoming event (M6): "Em N dias", "Amanhã" and "Hoje" by Brasília's calendar,
 * and "Agora" from the start to the end (an event that started without an end is already Anterior).
 */
export function countdown(event: TicketEvent, now: Date): string {
  return new Date(event.startsAt).getTime() <= now.getTime()
    ? "Agora"
    : formatDaysUntil(event.startsAt, now);
}

const minuteMs = 60_000;

/** "3 h 20 min", "3 h", "20 min": what is left, never less than a minute. */
function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / minuteMs));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours === 0 ? "" : `${hours} h`, rest === 0 ? "" : `${rest} min`]
    .filter((part) => part !== "")
    .join(" ");
}

/**
 * How far the event is, on its ticket (M24, M25): the countdown in days, how long is left on the day,
 * and what became of it afterwards. `live` is today, or happening now: the ticket is shown at the door.
 */
export function eventMoment(event: TicketEvent, now: Date): { moment: TicketMoment; when: string } {
  if (event.status === "cancelled") {
    return { moment: "cancelled", when: "Evento cancelado" };
  }
  if (isOver(event, now)) {
    return { moment: "past", when: "Já aconteceu" };
  }
  const left = new Date(event.startsAt).getTime() - now.getTime();
  if (left <= 0) {
    return { moment: "live", when: "Acontecendo agora" };
  }
  const days = formatDaysUntil(event.startsAt, now);
  return days === "Hoje"
    ? { moment: "live", when: `Hoje, começa em ${timeLeft(left)}` }
    : { moment: "ahead", when: days };
}

export type TicketState = "valid" | "issuing" | "used" | "cancelled";

/**
 * The Ingresso's state (M3): a cancelled event cancels the ticket, even one still being issued and
 * even if the API sent a token; past and not cancelled, it stays Válido until it is used.
 */
export function ticketState(ticket: TicketView): TicketState {
  if (ticket.event.status === "cancelled") {
    return "cancelled";
  }
  switch (ticket.status) {
    case "issued":
      return "valid";
    case "used":
      return "used";
    case "pending_mint":
      return "issuing";
  }
}

/** "Entrou às 21:42". */
export function enteredAt(ticket: Pick<TicketView, "checkedInAt">): string {
  return ticket.checkedInAt === null ? "Entrou" : `Entrou às ${formatClock(ticket.checkedInAt)}`;
}

/** Whoever bought changes the holder until the entry (SPEC-019 T8), while the event is ahead. */
export function canChangeHolder(ticket: TicketView, now: Date): boolean {
  const state = ticketState(ticket);
  return (
    ticket.holderName !== null &&
    (state === "valid" || state === "issuing") &&
    !isPastEvent(ticket.event, now)
  );
}

const present = (part: string | null | undefined): part is string =>
  typeof part === "string" && part !== "";

/** "Casa Fluida · São Paulo": on the ticket (M9, M20). */
export function venueAndCity(event: TicketEvent): string | null {
  return eventPlace(event);
}

/** "Qui, 5 nov · Rio de Janeiro": the other events and Anteriores (M9). */
export function dateAndCity(event: TicketEvent): string {
  return [formatShortDate(event.startsAt), event.city?.name].filter(present).join(" · ");
}

/** "Seg, 12 de outubro, 21h · Casa Fluida, São Paulo": under the opened ticket's title (M9). */
export function eventDetail(event: TicketEvent): string {
  const place = [event.venueName, event.city?.name].filter(present).join(", ");
  return [formatEventStart(event.startsAt), place].filter(present).join(" · ");
}

/** "Seu ingresso", "Seus 3 ingressos": above the list of the opened ticket. */
export function ticketsHeading(count: number): string {
  return count === 1 ? "Seu ingresso" : `Seus ${count} ingressos`;
}

/** "Ingresso 1 de 3" over the ticket on the phone and at the door; "Seu ingresso" for one. */
export function ticketPosition(index: number, count: number): string {
  return count <= 1 ? ticketsHeading(count) : `Ingresso ${index + 1} de ${count}`;
}

/** The ticket's code, or its place while it is being issued. */
export function ticketCode(ticket: TicketView): string {
  return ticket.code ?? "AX-····";
}

/** How many tickets are of events ahead, for the Conta (SPEC-016 S34). */
export function upcomingCount(tickets: readonly TicketView[], now: Date): number {
  return tickets.filter((ticket) => !isPastEvent(ticket.event, now)).length;
}
