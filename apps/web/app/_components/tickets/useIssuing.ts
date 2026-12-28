"use client";

import { useEffect } from "react";

import type { TicketView } from "../../_lib/api/tickets";
import { ticketState } from "../../_lib/site/tickets";
import { useMyTickets } from "./MyTickets";

const ISSUING_POLL_MS = 5_000;
/** At the door, the ticket turns into "Bom evento!" as soon as it is read (SPEC-009 §9). */
const DOOR_POLL_MS = 3_000;

/** Reads these tickets again and again, while there are any. */
function useFollowed(ids: string, everyMs: number): void {
  const { readTickets } = useMyTickets();
  useEffect(() => {
    if (ids === "") {
      return;
    }
    const timer = window.setInterval(() => readTickets(ids.split(","), true), everyMs);
    return () => window.clearInterval(timer);
  }, [ids, everyMs, readTickets]);
}

/** Reads the tickets that are still being issued again, until they are ready (SPEC-014 M4). */
export function useIssuing(tickets: readonly TicketView[]): void {
  const issuing = tickets.filter((ticket) => ticketState(ticket) === "issuing");
  useFollowed(issuing.map((ticket) => ticket.id).join(","), ISSUING_POLL_MS);
}

/** Reads the ticket shown at the door again, until it is used; null while the door is closed. */
export function useEntering(ticket: TicketView | null): void {
  useFollowed(ticket !== null && ticketState(ticket) === "valid" ? ticket.id : "", DOOR_POLL_MS);
}
