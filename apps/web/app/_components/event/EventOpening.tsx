"use client";

import { Button } from "@access/ui/components/button";
import { FloatingBar } from "@access/ui/components/floating-bar";
import { Skeleton } from "@access/ui/components/skeleton";
import { TopBar } from "@access/ui/components/top-bar";
import { cn } from "@access/ui/lib/utils";

import type { ListedEvent } from "../../_lib/api/listing";
import { formatPrice } from "../../_lib/format";
import { EventInfo } from "./EventInfo";
import { EventLayout } from "./EventLayout";
import { EventPoster } from "./EventPoster";

const arriving = "animate-in fade-in-0 duration-(--duration-troca)";

/**
 * The event's page from the moment it is touched on the site until it arrives (SPEC-016 S30): what
 * the card already knew in its final place, and an esqueleto for the rest. Over the list, under the
 * desktop's header.
 */
export function EventOpening({ event, onBack }: { event: ListedEvent; onBack: () => void }) {
  const { minPriceCents } = event;
  const label = minPriceCents === null ? "Ingressos" : "A partir de";
  const price = minPriceCents === null ? "Esgotados" : formatPrice(minPriceCents);

  return (
    <div aria-busy className="fixed inset-0 isolate z-50 overflow-hidden md:z-20 md:pt-bar">
      {/* The page comes in under the poster, which is whole from the first frame. */}
      <div aria-hidden className={cn("absolute inset-0 -z-10 bg-bg-canvas", arriving)} />
      <p role="status" className="sr-only">
        Abrindo {event.name}
      </p>
      <TopBar
        className={cn("z-20 md:hidden", arriving)}
        type="navigation"
        title=""
        onBack={onBack}
        actions="loading"
      />
      <EventLayout
        poster={<EventPoster slug={event.slug} coverUrl={event.coverUrl} leaves={false} />}
        hasCover={event.coverUrl !== null}
        main={false}
        aside={
          <>
            <FloatingBar className={arriving}>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="type-body-s text-text-secondary">{label}</span>
                <span className="truncate type-heading-h3 text-text-primary">{price}</span>
              </div>
              {minPriceCents === null ? null : (
                <Button variant="inverse" loading>
                  Comprar ingresso
                </Button>
              )}
            </FloatingBar>
            <aside
              className={cn(
                "hidden rounded-lg border border-border-subtle bg-bg-surface py-6 md:block md:w-1/3 md:shrink-0",
                arriving,
              )}
            >
              <div className="flex flex-col gap-0-5 px-6 pb-5">
                <span className="type-body-s text-text-secondary">{label}</span>
                <span className="type-heading-h2 text-text-primary">{price}</span>
              </div>
              <div className="h-px bg-border-subtle" />
              <div className="flex flex-col gap-4 px-6 pt-6">
                <Skeleton className="h-6 w-3/4 rounded-sm" />
                <Skeleton className="h-bar w-full rounded-md" />
                <Skeleton className="h-bar w-full rounded-md" />
                <Skeleton className="h-control-lg w-full rounded-full" />
              </div>
            </aside>
          </>
        }
      >
        <div className={cn("flex flex-col items-start gap-2 px-4 md:px-0", arriving)}>
          <p className="type-heading-h1 text-text-primary md:type-display-l">{event.name}</p>
          <p className="type-body-m text-text-secondary md:type-body-l">
            Organizado por {event.producerName}
          </p>
        </div>
        <div className={arriving}>
          <EventInfo event={{ ...event, endsAt: null, address: null }} />
        </div>
        <div className={cn("flex flex-col gap-3 px-4 md:px-0", arriving)}>
          <Skeleton className="h-6 w-column-l rounded-sm" />
          <Skeleton className="h-4 w-full rounded-sm" />
          <Skeleton className="h-4 w-3/4 rounded-sm" />
        </div>
      </EventLayout>
    </div>
  );
}
