import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";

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
