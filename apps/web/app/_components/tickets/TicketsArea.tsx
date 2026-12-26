"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";

import { forgetReturn, ticketsArrived } from "../../_lib/site/ticket-scene";
import { ticketsTab } from "../../_lib/site/tickets";
import { TicketScreen } from "./TicketScreen";
import { TicketsScreen } from "./TicketsScreen";

const isServer = typeof window === "undefined";
const useBrowserLayoutEffect = isServer ? () => undefined : useLayoutEffect;

/**
 * Meus ingressos and the opened ticket (SPEC-014 9F): both routes show this area, which reads the
 * address. So a ticket opens and closes at once, with what the list already has, and the browser's
 * back and forward, a reload and a link lead to the same screens.
 */
export function TicketsArea() {
  const pathname = usePathname();
  const aba = useSearchParams().get("aba") ?? undefined;
  const ticketId = /^\/me\/tickets\/([^/]+)\/?$/.exec(pathname)?.[1] ?? null;
  const opened = ticketId !== null;

  useBrowserLayoutEffect(ticketsArrived, [pathname, aba]);
  useEffect(() => forgetReturn, []);
  // The address changes without a navigation, which would bring the title.
  useEffect(() => {
    document.title = `${opened ? "Ingresso" : "Meus ingressos"} · Access`;
  }, [opened]);

  return ticketId === null ? (
    <TicketsScreen tab={ticketsTab(aba)} />
  ) : (
    <TicketScreen ticketId={decodeURIComponent(ticketId)} />
  );
}
