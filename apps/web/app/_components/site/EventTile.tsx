"use client";

import { ShowcaseCard } from "@access/ui/components/showcase-card";
import Link from "next/link";
import { type MouseEvent, useLayoutEffect, useRef } from "react";

import type { ListedEvent } from "../../_lib/api/listing";
import { formatEventDay, formatPrice } from "../../_lib/format";
import { siteCityLabel } from "../../_lib/site/city";
import { landPoster, type PosterOrigin, posterExpected } from "../../_lib/site/poster-flight";

/** Opens an event from its poster (SPEC-016 S30). */
export type OpenEvent = (event: ListedEvent, poster: Element, origin: PosterOrigin) => void;

export function eventPlace(event: Pick<ListedEvent, "venueName" | "city">): string {
  return [event.venueName, event.city === null ? null : siteCityLabel(event.city)]
    .filter((part) => part !== null && part !== "")
    .join(" · ");
}

/** A click that opens the page here, and not in another tab or window. */
export function plainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/** An event of the site as a card that leads to its page (Cartão da vitrine, 314:38). */
export function EventTile({
  event,
  onOpen,
  origin,
  rowOnPhone = false,
  lazy = false,
}: {
  event: ListedEvent;
  onOpen: OpenEvent;
  origin: PosterOrigin;
  rowOnPhone?: boolean;
  lazy?: boolean;
}) {
  const poster = useRef<HTMLSpanElement>(null);

  // Back from the event's page: its poster returns to this card, once the browser has scrolled the
  // list to where it was, which is before the next frame.
  useLayoutEffect(() => {
    const card = poster.current;
    if (card === null || !posterExpected(event.slug, origin)) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      landPoster(event.slug, card);
      card.closest("a")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [event.slug, origin]);

  return (
    <ShowcaseCard
      asChild
      posterRef={poster}
      title={event.name}
      coverUrl={event.coverUrl}
      date={formatEventDay(event.startsAt)}
      place={eventPlace(event)}
      price={event.minPriceCents === null ? null : formatPrice(event.minPriceCents)}
      rowOnPhone={rowOnPhone}
      lazy={lazy}
    >
      <Link
        href={`/e/${event.slug}`}
        prefetch={false}
        onClick={(click) => {
          if (plainClick(click) && poster.current !== null) {
            onOpen(event, poster.current, origin);
          }
        }}
      />
    </ShowcaseCard>
  );
}
