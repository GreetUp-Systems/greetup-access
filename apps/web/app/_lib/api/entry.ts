import { apiRequest } from "./client";

// Mirrors of the door's views (apps/api/src/tickets/check-ins.types.ts, SPEC-009 §6).

export interface EntryTicket {
  code: string;
  ticketType: string;
}

export interface EventEntry {
  sold: number;
  entered: number;
  ticketTypes: Array<{ id: string; name: string; sold: number; entered: number }>;
  firstEntryAt: string | null;
  lastEntryAt: string | null;
  recent: Array<EntryTicket & { checkedInAt: string }>;
}

export interface AdmittedTicket {
  result: "admitted";
  ticket: EntryTicket;
  checkedInAt: string;
  entered: number;
}

export type CheckInResult =
  | AdmittedTicket
  | { result: "already_used"; ticket: EntryTicket; checkedInAt: string }
  | { result: "other_event"; ticket: EntryTicket; eventName: string }
  | { result: "invalid" };

/** A ticket found by its code: the e-mail is checked with the person at the door (C5). */
export interface FoundTicket extends EntryTicket {
  holderEmailMasked: string;
  checkedInAt: string | null;
}

/** What was read. Repeated with the same `attemptId`, it gets the same answer (C6). */
export type CheckInAttempt = { attemptId: string } & ({ qrToken: string } | { code: string });

export function getEventEntry(token: string, eventId: string): Promise<EventEntry> {
  return apiRequest<EventEntry>(`/events/${eventId}/entry`, { token });
}

export function checkIn(
  token: string,
  eventId: string,
  attempt: CheckInAttempt,
  signal?: AbortSignal,
): Promise<CheckInResult> {
  return apiRequest<CheckInResult>(`/events/${eventId}/check-ins`, {
    method: "POST",
    token,
    body: attempt,
    ...(signal === undefined ? {} : { signal }),
  });
}

export function findEntryTicket(
  token: string,
  eventId: string,
  code: string,
): Promise<FoundTicket> {
  return apiRequest<FoundTicket>(`/events/${eventId}/entry/tickets/${encodeURIComponent(code)}`, {
    token,
  });
}
