import type { Metadata } from "next";

import { TicketsArea } from "../../../../_components/tickets/TicketsArea";

export const metadata: Metadata = { title: "Ingresso · Access" };
export const dynamic = "force-dynamic";

/** `/me/tickets/[id]`: the opened ticket, among the tickets of its event (SPEC-014 M4, 9F). */
export default function TicketPage() {
  return <TicketsArea />;
}
