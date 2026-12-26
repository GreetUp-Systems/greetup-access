import { Skeleton } from "@access/ui/components/skeleton";

import { TextSkeleton } from "../TextSkeleton";
import { TicketSkeleton } from "./TicketsStates";

/**
 * Figma: Ingresso · Carregando (465:7936, 465:7950): before the ticket is known, the back, the
 * title and the detail, the list and the notice on the desktop, and the ticket, as esqueletos.
 */
export function TicketLoading() {
  return (
    <div aria-busy className="flex flex-col">
      <span role="status" className="sr-only">
        Carregando
      </span>
      {/* Phone: the Barra superior's back and title. */}
      <div className="flex h-12 items-center gap-2 md:hidden">
        <Skeleton className="size-control-md rounded-full" />
        <TextSkeleton text="Ingresso 1 de 2" type="type-heading-h4" />
      </div>
      <Skeleton className="hidden size-control-md rounded-full md:block" />
      <div className="mt-2 flex flex-col md:mt-4 md:flex-row md:items-start md:gap-16">
        <div className="hidden min-w-0 flex-1 flex-col md:flex">
          <TextSkeleton text="Festival de Inverno" type="type-heading-h1" />
          <div className="mt-2">
            <TextSkeleton text="Seg, 12 de outubro, 21h · Casa Fluida" type="type-body-l" />
          </div>
          <div className="mt-8">
            <TextSkeleton text="Seus 2 ingressos" type="type-heading-h4" />
          </div>
          <div className="mt-3 flex flex-col gap-2-5">
            {["1", "2"].map((position) => (
              <Skeleton key={position} className="h-16 rounded-lg" />
            ))}
          </div>
          <div className="mt-3">
            <TextSkeleton
              text="Mostre o QR Code na entrada. Cada ingresso vale uma entrada."
              type="type-body-m"
            />
          </div>
        </div>
        <div className="md:w-1/3 md:shrink-0">
          <TicketSkeleton layout="open" />
        </div>
      </div>
    </div>
  );
}
