import { apiFile, apiRequest } from "./client";

// Mirrors of the list's views (apps/api/src/tickets/participants.types.ts, SPEC-012 §5).

export interface Participant {
  ticketId: string;
  /** Null for the seconds between the payment and the issue. */
  code: string | null;
  ticketType: string;
  /** Null when sold before the holders existed: the e-mail is then the buyer's. */
  holderName: string | null;
  email: string;
  documentMasked: string | null;
  purchasedAt: string;
  checkedInAt: string | null;
}

export interface Participants {
  door: "not_open" | "open" | "closed" | null;
  total: number;
  ticketTypes: Array<{ id: string; name: string; sold: number }>;
  counts: { all: number; entered: number };
  items: Participant[];
  nextCursor: string | null;
}

export interface ParticipantsFilter {
  query?: string;
  entry?: "entered" | "not_entered";
  ticketTypeId?: string;
}

/** The search goes in the body: a name in the address would end in the host's logs (P6). */
export function searchParticipants(
  token: string,
  eventId: string,
  body: ParticipantsFilter & { cursor?: string; limit?: number },
  signal?: AbortSignal,
): Promise<Participants> {
  return apiRequest<Participants>(`/events/${eventId}/participants/search`, {
    method: "POST",
    token,
    body,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** The spreadsheet of the same filters. */
export function exportParticipants(
  token: string,
  eventId: string,
  body: ParticipantsFilter,
): Promise<Blob> {
  return apiFile(`/events/${eventId}/participants/export`, { method: "POST", token, body });
}
