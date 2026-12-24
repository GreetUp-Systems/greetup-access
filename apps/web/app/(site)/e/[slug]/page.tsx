import { Status } from "@access/ui/components/status";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { EventHeader } from "../../../_components/event/EventHeader";
import { EventInfo } from "../../../_components/event/EventInfo";
import { EventLayout } from "../../../_components/event/EventLayout";
import { EventPoster } from "../../../_components/event/EventPoster";
import { EventPurchase } from "../../../_components/event/EventPurchase";
import { Providers } from "../../../_components/Providers";
import { SiteFooter } from "../../../_components/site/SiteFooter";
import { getPublicEvent } from "../../../_lib/api/events";
import { formatEventStart } from "../../../_lib/format";
import { saleState } from "../../../_lib/ticket-selection";

// Rendered on the server: the shared link's preview and the content work without JavaScript
// (SPEC-014 §7). Availability changes all the time, so nothing is cached.
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

// The review sends the buyer back with the chooser's Pix range notice (SPEC-014 §7).
const returnedNotices = {
  "valor-minimo": { kind: "below_minimum" },
  "valor-maximo": { kind: "above_maximum" },
} as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const event = await getPublicEvent((await params).slug);
  if (event === null) {
    return { title: "Evento não encontrado · Access" };
  }
  const title = `${event.name} · Access`;
  const description = `${formatEventStart(event.startsAt)} · ${event.venueName ?? event.address ?? ""}`;
  // The cover is also the shared link's image (SPEC-016 S13).
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      ...(event.coverUrl === null ? {} : { images: [{ url: event.coverUrl }] }),
    },
  };
}

/**
 * Figma: Página do evento (138:322 mobile, 140:931 desktop) and its closed-sales states; with the
 * event's cover, 600:3351 and 387:4114 (SPEC-015 E7).
 */
export default async function EventPage({ params, searchParams }: PageProps) {
  const event = await getPublicEvent((await params).slug);
  const aviso = (await searchParams)?.aviso;
  if (event === null) {
    notFound();
  }
  const sale = saleState(event, new Date());
  const hasCover = event.coverUrl !== null;

  return (
    <Providers>
      <EventHeader slug={event.slug} />
      <EventLayout
        poster={<EventPoster slug={event.slug} coverUrl={event.coverUrl} />}
        hasCover={hasCover}
        aside={
          <EventPurchase
            event={event}
            sale={sale}
            initialNotice={
              typeof aviso === "string" && aviso in returnedNotices
                ? returnedNotices[aviso as keyof typeof returnedNotices]
                : null
            }
          />
        }
      >
        <header className="flex flex-col items-start gap-2 px-4 md:px-0">
          {event.status === "cancelled" ? (
            <>
              <Status status="cancelled" size="s" className="md:hidden" />
              <Status status="cancelled" size="m" className="hidden md:inline-flex" />
            </>
          ) : null}
          <h1 className="type-heading-h1 text-text-primary md:type-display-l">{event.name}</h1>
          <p className="type-body-m text-text-secondary md:type-body-l">
            Organizado por {event.producer.displayName}
          </p>
        </header>

        <EventInfo event={event} />

        {event.description !== null ? (
          <EventSection title="Sobre o evento">{event.description}</EventSection>
        ) : null}
        <EventSection title="Como funciona">
          Você paga por Pix e o ingresso com QR Code fica na sua conta, pronto para mostrar na
          entrada.
        </EventSection>
        {event.refundPolicy !== null ? (
          <EventSection title="Política de reembolso">{event.refundPolicy}</EventSection>
        ) : null}
        {/* Room for the floating purchase bar on the phone. */}
        <div className="h-bar md:hidden" aria-hidden />
      </EventLayout>
      <SiteFooter />
    </Providers>
  );
}

function EventSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 px-4 md:gap-3 md:px-0">
      <h2 className="type-heading-h4 text-text-primary md:type-heading-h3">{title}</h2>
      <p className="type-body-m whitespace-pre-line text-text-secondary md:type-body-l">
        {children}
      </p>
    </section>
  );
}
