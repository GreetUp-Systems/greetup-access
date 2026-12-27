import { type DoorState } from "../events/event-door";

export interface EntryDoorView {
  state: DoorState;
  opensAt: string;
  closesAt: string;
}

export interface EventEntryView {
  /** Null while the event is a draft and after it is cancelled. */
  door: EntryDoorView | null;
  sold: number;
  entered: number;
  ticketTypes: Array<{ id: string; name: string; sold: number; entered: number }>;
  firstEntryAt: string | null;
  lastEntryAt: string | null;
  recent: Array<{
    code: string;
    ticketType: string;
    holderName: string | null;
    checkedInAt: string;
  }>;
}

export interface ReadTicketView {
  code: string;
  ticketType: string;
  /** Who uses it, to compare with a document (SPEC-019 T7); null when sold without a holder. */
  holderName: string | null;
  /** `•••.982.247-••`, when the event asks for the CPF. */
  holderDocumentMasked: string | null;
}

/** What a reading means at the door (SPEC-009 §6); every reading understood answers 200. */
export type CheckInResultView =
  | { result: "admitted"; ticket: ReadTicketView; checkedInAt: string; entered: number }
  | { result: "already_used"; ticket: ReadTicketView; checkedInAt: string }
  | { result: "other_event"; ticket: ReadTicketView; eventName: string }
  | { result: "invalid" };

/** A typed code proves nothing by itself: the producer checks the person (C5). */
export interface EntryTicketView extends ReadTicketView {
  /** The holder's, or the buyer's when the ticket has no holder. */
  holderEmailMasked: string;
  checkedInAt: string | null;
}

export const recentEntriesLimit = 20;
