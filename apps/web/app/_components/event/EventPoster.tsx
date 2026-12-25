"use client";

import { EventCover } from "@access/ui/components/event-cover";
import { cn } from "@access/ui/lib/utils";
import { useLayoutEffect, useRef } from "react";

import { landPoster, launchPoster, takeArrival } from "../../_lib/site/poster-flight";

/**
 * The event's poster on its page. Opened from the site, it arrives from the card that was touched;
 * leaving, it takes off back to it (SPEC-016 S30). A link of the event just shows it.
 */
export function EventPoster({
  slug,
  coverUrl,
  leaves = true,
}: {
  slug: string;
  coverUrl: string | null;
  /** Off while the page is being opened: the event's own page takes its place. */
  leaves?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // An event opens at the top of its page. Next.js leaves a page that barely scrolls where the
    // list was held, since its first element is already in view.
    if (leaves && takeArrival(slug)) {
      window.scrollTo(0, 0);
    }
    // The brand's art, of an event without a cover, has another shape on the page.
    const image = coverUrl === null ? null : ref.current?.querySelector("img");
    if (!image) {
      return;
    }
    landPoster(slug, image);
    return leaves ? () => launchPoster(slug, image) : undefined;
  }, [slug, coverUrl, leaves]);

  return (
    // Over the texts on its way; the brand's art stays under the title.
    <div ref={ref} className={cn(coverUrl !== null && "relative z-10")}>
      <EventCover src={coverUrl} className={cn(coverUrl === null && "-mt-top-bar md:mt-0")} />
    </div>
  );
}
