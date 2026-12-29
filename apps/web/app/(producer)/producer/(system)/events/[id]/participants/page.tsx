import type { Metadata } from "next";

import { ParticipantsScreen } from "../../../../../../_components/producer/participants/ParticipantsScreen";

export const metadata: Metadata = { title: "Participantes · Access" };

/** `/producer/events/[id]/participants`: who goes to the event (SPEC-012). */
export default async function ParticipantsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ParticipantsScreen key={id} eventId={id} />;
}
