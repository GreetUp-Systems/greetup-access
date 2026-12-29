import { type DoorState } from "../events/event-door";

/** One paid ticket, with who uses it now (SPEC-012 P4). */
export interface ParticipantView {
  ticketId: string;
  /** Null for the seconds between the payment and the issue. */
  code: string | null;
  ticketType: string;
  /** Null when sold before the holders existed: the e-mail is then the buyer's. */
  holderName: string | null;
  email: string;
  /** `•••.982.247-••`, when the event asks for the CPF. */
  documentMasked: string | null;
  purchasedAt: string;
  checkedInAt: string | null;
}

export interface ParticipantsView {
  /** Null while the event is a draft and after it is cancelled. */
  door: DoorState | null;
  /** The whole event, whatever the filters. */
  total: number;
  ticketTypes: Array<{ id: string; name: string; sold: number }>;
  /** Under the search and the ticket type, but not under the entry filter. */
  counts: { all: number; entered: number };
  items: ParticipantView[];
  nextCursor: string | null;
}

export interface ParticipantRecord {
  ticketId: string;
  tokenId: number | null;
  ticketType: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  documentMasked: string | null;
  purchasedAt: Date;
  checkedInAt: Date | null;
  /** What the list is ordered by; the ticket id decides between equals. */
  sortName: string;
}

/** Where a page ended. */
export type ParticipantPosition = Pick<ParticipantRecord, "sortName" | "ticketId">;
