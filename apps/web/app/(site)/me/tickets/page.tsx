import type { Metadata } from "next";

import { TicketsArea } from "../../../_components/tickets/TicketsArea";

export const metadata: Metadata = { title: "Meus ingressos · Access" };
// The area reads the tab from the address, also on the server.
export const dynamic = "force-dynamic";

/** `/me/tickets` and `/me/tickets?aba=anteriores`: Meus ingressos (SPEC-014 9D, 9F, M2). */
export default function MyTicketsPage() {
  return <TicketsArea />;
}
