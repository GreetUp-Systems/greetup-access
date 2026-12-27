import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EntryScreen } from "../../../../../_components/producer/entry/EntryScreen";

export const metadata: Metadata = {
  title: "Entrada · Access",
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * Entrada (SPEC-009 §8): /producer/entry, /producer/entry/:id and /producer/entry/:id/scan. One page
 * for the three, so the reader opens over the door and the browser's back closes it.
 */
export default async function EntryPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  const [eventId, action, ...rest] = path;
  if (
    (eventId !== undefined && !uuid.test(eventId)) ||
    (action !== undefined && action !== "scan") ||
    rest.length > 0
  ) {
    notFound();
  }
  return <EntryScreen />;
}
