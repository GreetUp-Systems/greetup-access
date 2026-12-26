import type { Metadata } from "next";

import { EventArea } from "../../../../../../../_components/producer/event/EventArea";

export const metadata: Metadata = { title: "Novo evento · Access" };
// The area reads the question from the address, also on the server.
export const dynamic = "force-dynamic";

/** `/producer/events/[id]/details`: the last three questions (SPEC-015 15G). */
export default function EventDetailsPage() {
  return <EventArea />;
}
