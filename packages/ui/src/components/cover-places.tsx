import type { ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

const piece = "relative block overflow-hidden rounded-md border border-border-subtle bg-bg-canvas";

function Cover({ src }: { src: string }) {
  return (
    <img src={src} alt="" draggable={false} className="block aspect-video w-full object-cover" />
  );
}

function Lines() {
  return (
    <span className="flex flex-col gap-1 p-2">
      <span className="bone h-1 w-3/4" />
      <span className="bone h-1 w-1/2" />
    </span>
  );
}

function Place({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li className="flex min-w-0 flex-1 flex-col gap-2">
      <span
        aria-hidden
        className="flex h-column-s items-center justify-center rounded-lg bg-bg-subtle"
      >
        {children}
      </span>
      <span className="text-center type-body-s text-text-secondary">{name}</span>
    </li>
  );
}

/**
 * Figma: Onde a capa aparece (677:344), Largura = Desktop (one under the other, `beside` the cover) ·
 * Celular (side by side, under it). The cover that was sent on the site's card, on the event's page
 * and on the ticket.
 */
function CoverPlaces({ src, className }: { src: string; className?: string }) {
  return (
    <section
      data-slot="cover-places"
      aria-labelledby="cover-places-title"
      className={cn("flex flex-col gap-3", className)}
    >
      <h2 id="cover-places-title" className="type-body-m-strong text-text-primary">
        Onde ela aparece
      </h2>
      <ul className="flex gap-2 beside:flex-col beside:gap-3">
        <Place name="No site">
          <span className={cn(piece, "w-24 max-w-9/10")}>
            <Cover src={src} />
            <Lines />
          </span>
        </Place>
        <Place name="Na página do evento">
          <span className={cn(piece, "h-24 w-16")}>
            <Cover src={src} />
            <Lines />
            <span className="absolute inset-x-1-5 bottom-1-5 h-2-5 rounded-full bg-bg-accent" />
          </span>
        </Place>
        <Place name="No ingresso">
          <span className={cn(piece, "h-24 w-bar")}>
            <Cover src={src} />
            <span className="mt-2 block border-t-2 border-dashed border-border-strong" />
            <span className="mx-auto mt-2 block size-6 rounded-xs bg-bg-inverse" />
          </span>
        </Place>
      </ul>
    </section>
  );
}

export { CoverPlaces };
