import { Button } from "@access/ui/components/button";
import { OpenArches } from "@access/ui/components/open-arches";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import Link from "next/link";

import { siteLinks } from "../../_lib/site/account";

/**
 * Figma: Meus ingressos · Vazio (176:5667, 176:2209), Sem próximos (465:18713, 465:18777) and
 * Anteriores · Vazio (465:18822, 465:18890): the brand's arches around what is missing and, with
 * nothing ahead, the way to find an event (M26).
 */
export function TicketsEmpty({
  title,
  description,
  explore = false,
}: {
  title: string;
  description: string;
  explore?: boolean;
}) {
  return (
    <div className="relative isolate mt-4 flex min-h-empty-text flex-col justify-end overflow-hidden pb-10 md:mx-auto md:w-feature-art">
      <OpenArches className="-z-10" />
      <div className="mx-auto flex w-full max-w-search-field flex-col items-center gap-2 text-center md:max-w-city-panel">
        <h2 className="type-heading-h3 text-balance text-text-primary">{title}</h2>
        <p className="type-body-m text-balance text-text-secondary">{description}</p>
        {explore ? (
          <Button asChild variant="inverse" className="mt-2">
            <Link href={siteLinks.explore.href}>Explorar eventos</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Figma: Meus ingressos · Carregando (465:18230, 465:18327): the title and the tabs are real; the next
 * event's ticket, and on the phone the first of the pile, as esqueletos of their own size.
 */
export function TicketsLoading() {
  return (
    <div aria-busy className="flex flex-col gap-12">
      <span role="status" className="sr-only">
        Carregando
      </span>
      <TicketSkeleton layout="card" />
      <Skeleton className="h-20 rounded-xl md:hidden" />
    </div>
  );
}

/** A ticket still to come, with the notches of its stub. */
export function TicketSkeleton({ layout }: { layout: "card" | "open" }) {
  return (
    <div aria-hidden data-layout={layout} className="ticket-pass bg-transparent">
      <Skeleton className="absolute inset-0 rounded-xl" />
      {/* The cover, the words and the stub, for the size alone. */}
      <div className={cn("p-2-5 pb-0", layout === "card" && "md:p-3 md:pr-0")}>
        <div className="aspect-video" />
      </div>
      <div
        className={cn(
          "invisible flex flex-col gap-1-5 px-5 pt-4 pb-5 type-body-m",
          layout === "card" && "md:justify-center",
        )}
      >
        <p>Em 6 dias</p>
        <p className={layout === "card" ? "type-heading-h2" : "type-heading-h3"}>Festival</p>
        <p>Seg, 12 out · 21h</p>
        <p>Casa Fluida · São Paulo</p>
      </div>
      <div className="ticket-stub" />
    </div>
  );
}
