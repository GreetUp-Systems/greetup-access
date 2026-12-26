"use client";

import { useEffect } from "react";

import type { TicketView } from "../../_lib/api/tickets";
import { ticketState } from "../../_lib/site/tickets";
import { useMyTickets } from "./MyTickets";

const ISSUING_POLL_MS = 5_000;

/** Reads the tickets that are still being issued again, until they are ready (SPEC-014 M4). */
export function useIssuing(tickets: readonly TicketView[]): void {
  const { readTickets } = useMyTickets();
  const issuing = tickets
    .filter((ticket) => ticketState(ticket) === "issuing")
    .map((ticket) => ticket.id)
    .join(",");
  useEffect(() => {
    if (issuing === "") {
      return;
    }
    const timer = window.setInterval(() => readTickets(issuing.split(","), true), ISSUING_POLL_MS);
    return () => window.clearInterval(timer);
  }, [issuing, readTickets]);
}
