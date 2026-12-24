"use client";

import { Button } from "@access/ui/components/button";
import {
  PosterDeck,
  PosterDeckDots,
  PosterLight,
  usePosterDeck,
} from "@access/ui/components/poster-deck";
import { cn } from "@access/ui/lib/utils";
import { Calendar, ChevronLeft, ChevronRight, Flame, MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

import type { ListedEvent } from "../../_lib/api/listing";
import { formatEventStart, formatPrice } from "../../_lib/format";
import { landPoster, openedFromDeck, posterExpected } from "../../_lib/site/poster-flight";
import { eventPlace, type OpenEvent, plainClick } from "./EventTile";

const riseStepMs = 45;

/**
 * Figma: Destaques (325:107 on the desktop, 327:657 on the phone): the posters of the moment in a
 * deck that is dragged, with the light of the one in front over the top of the page, and its words
 * beside it (SPEC-016 S29). It never moves by itself.
 */
export function Highlights({
  events: highlighted,
  onOpen,
}: {
  events: ListedEvent[];
  onOpen: OpenEvent;
}) {
  const router = useRouter();
  // The deck is of posters: the API only highlights events that have one.
  const events = highlighted.filter((event) => event.coverUrl !== null);
  const root = useRef<HTMLElement>(null);
  // Back from an event opened here, the deck has it in front.
  const [start] = useState(() =>
    Math.max(
      0,
      events.findIndex((event) => event.slug === openedFromDeck()),
    ),
  );
  const deck = usePosterDeck(events.length, start);
  const posters = events.flatMap(({ slug, name, coverUrl }) =>
    coverUrl === null ? [] : [{ id: slug, src: coverUrl, alt: `Cartaz de ${name}` }],
  );

  const front = (): HTMLElement | null =>
    root.current?.querySelector(`[data-poster="${deck.index}"]`) ?? null;

  const arriving = events[start]?.slug;
  useLayoutEffect(() => {
    const poster = root.current?.querySelector<HTMLElement>(`[data-poster="${start}"]`);
    if (!poster || arriving === undefined || !posterExpected(arriving, "deck")) {
      return;
    }
    const frame = requestAnimationFrame(() => landPoster(arriving, poster));
    return () => cancelAnimationFrame(frame);
  }, [arriving, start]);

  return (
    <section ref={root} aria-label="Destaques" className="relative px-4">
      <PosterLight deck={deck} covers={posters.map(({ src }) => src)} className="-z-10" />
      <div className="mx-auto flex max-w-page-content flex-col gap-2 pt-2 pb-4 md:flex-row md:items-center md:gap-20 md:pt-8 md:pb-10">
        <div className="order-last grid md:order-none md:w-2/5 md:shrink-0">
          {events.map((event, index) => (
            <Words
              key={event.slug}
              event={event}
              active={index === deck.index}
              onOpen={() => {
                const poster = front();
                if (poster !== null) {
                  onOpen(event, poster, "deck");
                }
              }}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <PosterDeck
            deck={deck}
            posters={posters}
            aria-label="Cartazes em destaque. Use as setas para trocar."
            // Room for the ones waiting behind.
            className={cn(posters.length > 1 && "mr-6 md:mr-16")}
            onOpen={(index, poster) => {
              const event = events[index];
              if (event !== undefined) {
                onOpen(event, poster, "deck");
                router.push(`/e/${event.slug}`);
              }
            }}
          />
          {events.length > 1 ? (
            <div className="mt-2 flex items-center justify-center gap-2 md:mt-5 md:mr-16">
              <PosterDeckDots
                deck={deck}
                labels={events.map(({ name }) => name)}
                className="md:mr-auto md:-ml-1-5"
              />
              <Button
                variant="secondary"
                size="icon-m"
                aria-label="Destaque anterior"
                className="hidden md:inline-flex"
                onClick={deck.previous}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="secondary"
                size="icon-m"
                aria-label="Próximo destaque"
                className="hidden md:inline-flex"
                onClick={deck.next}
              >
                <ChevronRight />
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The words of an event, all of them in the same place: the page is as tall as the longest. */
function Words({
  event,
  active,
  onOpen,
}: {
  event: ListedEvent;
  active: boolean;
  onOpen: () => void;
}) {
  const place = eventPlace(event);
  const lines = [
    <span
      key="badge"
      className="flex h-status-m w-fit items-center gap-1-5 rounded-full bg-bg-accent px-3 type-badge-m text-text-on-accent"
    >
      <Flame aria-hidden className="size-icon-status-m" />
      Em alta
    </span>,
    <h2 key="name" className="type-heading-h2 text-text-primary md:type-display-l">
      {event.name}
    </h2>,
    <div
      key="details"
      className="flex flex-col gap-2 type-body-m text-text-secondary md:type-body-l [&_svg]:size-icon-sm [&_svg]:shrink-0"
    >
      <p className="flex items-center gap-2">
        <Calendar aria-hidden />
        {formatEventStart(event.startsAt)}
      </p>
      {place === "" ? null : (
        <p className="flex items-center gap-2">
          <MapPin aria-hidden />
          <span className="truncate">{place}</span>
        </p>
      )}
    </div>,
    <div key="action" className="flex items-center justify-between gap-5 md:justify-start">
      <p className="flex flex-col">
        <span className="type-body-s text-text-secondary">
          {event.minPriceCents === null ? "Ingressos" : "A partir de"}
        </span>
        <span className="type-heading-h3 text-text-primary">
          {event.minPriceCents === null ? "Esgotados" : formatPrice(event.minPriceCents)}
        </span>
      </p>
      <Button variant="inverse" size="l" asChild>
        <Link
          href={`/e/${event.slug}`}
          prefetch={false}
          aria-label={`Ver ingressos de ${event.name}`}
          onClick={(click) => {
            if (plainClick(click)) {
              onOpen();
            }
          }}
        >
          Ver ingressos
        </Link>
      </Button>
    </div>,
  ];

  return (
    <div
      aria-hidden={!active}
      inert={!active}
      className={cn(
        "col-start-1 row-start-1 flex flex-col gap-3 md:justify-center md:gap-5",
        !active && "invisible",
      )}
    >
      {lines.map((line, index) => (
        <div
          key={line.key}
          className={cn(active && "rise")}
          style={{ animationDelay: `${index * riseStepMs}ms` }}
        >
          {line}
        </div>
      ))}
    </div>
  );
}
