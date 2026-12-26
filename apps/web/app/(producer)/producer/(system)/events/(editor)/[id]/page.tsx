import type { Metadata } from "next";

import { EventArea } from "../../../../../../_components/producer/event/EventArea";

export const metadata: Metadata = { title: "Evento · Access" };
// The area reads the question from the address, also on the server.
export const dynamic = "force-dynamic";

/** `/producer/events/[id]`: the event page (SPEC-015 15G). */
export default function EventPage() {
  return <EventArea />;
}
