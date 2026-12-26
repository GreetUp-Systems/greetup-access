import { Slot } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";

import { CoverPoster, CoverTint } from "@access/ui/components/event-cover";
import { cn } from "@access/ui/lib/utils";

/** The other events, one over the other as in a wallet; from md, a grid of three (tickets.css). */
function TicketPile({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="ticket-pile" className={cn("ticket-pile", className)} {...props} />;
}

type TicketStripProps = Omit<ComponentProps<"div">, "title"> & {
  coverUrl: string | null;
  title: ReactNode;
  /** "Qui, 5 nov · Rio de Janeiro". */
  detail: ReactNode;
  /** "1 ingresso". */
  count: ReactNode;
  /** "Em 30 dias". */
  when: ReactNode;
  /** Renders the only child (a link) as the strip. */
  asChild?: boolean;
};

/**
 * Figma: Fita de ingresso (661:245), Largura = Celular (661:227) · Desktop (661:236). An event of the
 * pile, in the colors of its cover: on the phone a strip that the next one covers in part, on the
 * desktop a card with the whole cover.
 */
function TicketStrip({
  coverUrl,
  title,
  detail,
  count,
  when,
  asChild = false,
  className,
  children,
  ...props
}: TicketStripProps) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="ticket-strip"
      className={cn(
        "ticket-strip relative isolate flex w-full items-start gap-3 overflow-hidden rounded-xl border border-glass-lens bg-bg-surface p-4 text-text-primary outline-none md:flex-col md:items-stretch md:p-3 md:pb-5",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
        className,
      )}
      {...props}
    >
      <CoverTint src={coverUrl} />
      <CoverPoster src={coverUrl} className="w-20 rounded-md md:w-full md:rounded-lg" />
      <span className="flex min-w-0 flex-1 flex-col gap-0-5 md:flex-none md:px-2">
        <span className="truncate type-body-l-strong md:type-heading-h3">{title}</span>
        <span className="truncate type-body-s text-text-secondary">{detail}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0-5 md:flex-row md:items-center md:justify-between md:px-2">
        <span className="type-body-m-strong">{count}</span>
        <span className="type-body-s text-text-secondary">{when}</span>
      </span>
      <Slot.Slottable>{children}</Slot.Slottable>
    </Comp>
  );
}

export { TicketPile, TicketStrip, type TicketStripProps };
