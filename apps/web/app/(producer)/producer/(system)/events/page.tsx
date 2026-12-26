import type { Metadata } from "next";

import { EventsScreen } from "../../../../_components/producer/EventsScreen";

export const metadata: Metadata = {
  title: "Eventos · Access",
};

// The list reads its tab from the address, also on the server.
export const dynamic = "force-dynamic";

export default function EventsPage() {
  return <EventsScreen />;
}
