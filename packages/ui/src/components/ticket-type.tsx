import { Plus } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

interface TicketTypeProps {
  name: string | null;
  /** "120 ingressos". */
  quantity: string | null;
  /** Without the currency: "120", "62,50". */
  price: string | null;
}

function TicketTypeWords({ name, quantity, price }: TicketTypeProps) {
  return (
    <>
      <span className="flex min-w-0 flex-col gap-0-5 py-4 pr-4 pl-5">
        <span className="flex min-h-6 items-center type-body-l-strong wrap-anywhere text-text-primary">
          {name ?? <span className="bone w-1/2" />}
        </span>
        <span className="flex h-5 items-center type-body-m text-text-secondary">
          {quantity ?? <span className="bone w-1/3" />}
        </span>
      </span>
      <span className="flex items-baseline justify-center gap-1 px-2 tabular-nums">
        {price === null ? (
          <span className="bone w-1/2 self-center" />
        ) : (
          <>
            <span className="type-body-s text-text-secondary">R$</span>
            <span className="type-heading-h3 text-text-primary">{price}</span>
          </>
        )}
      </span>
    </>
  );
}

/**
 * Figma: Tipo de ingresso (677:273), a ticket type as the ticket it is, with the price on the stub
 * (create-event.css). In the list it is the button that opens its edition.
 */
function TicketTypeButton({
  name,
  quantity,
  price,
  className,
  ...props
}: Omit<ComponentProps<"button">, "name"> & TicketTypeProps) {
  return (
    <button
      type="button"
      data-slot="ticket-type"
      className={cn(
        "ticket-type cursor-pointer transition-colors duration-(--duration-troca) outline-none hover:bg-bg-subtle focus-visible:inset-ring-2 focus-visible:inset-ring-border-accent active:opacity-70",
        className,
      )}
      {...props}
    >
      <TicketTypeWords name={name} quantity={quantity} price={price} />
    </button>
  );
}

/** Figma: Estado = Prévia vazia · Preenchido, in the window of the type: what it is becoming. */
function TicketTypePreview({ className, ...words }: TicketTypeProps & { className?: string }) {
  return (
    <div
      aria-hidden
      data-slot="ticket-type-preview"
      className={cn("ticket-type bg-bg-canvas", className)}
    >
      <TicketTypeWords {...words} />
    </div>
  );
}

/** Figma: Adicionar tipo de ingresso (677:279). */
function AddTicketType({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="add-ticket-type"
      className={cn(
        "flex h-16 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong type-body-m-strong text-text-primary transition-colors duration-(--duration-troca) outline-none hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-accent focus-visible:outline-solid active:opacity-70 [&_svg]:size-icon-md",
        className,
      )}
      {...props}
    >
      <Plus aria-hidden />
      {children}
    </button>
  );
}

type SeatsBarProps = Omit<ComponentProps<"div">, "children"> & {
  types: ReadonlyArray<{ id: string; quantity: number }>;
  capacity: number;
  /** "150 de 300 lugares" and "Cabem mais 150". */
  taken: string;
  free: string;
};

/** Figma: Lugares (677:287). How much of the capacity the types already take, a stretch for each. */
function SeatsBar({ types, capacity, taken, free, className, ...props }: SeatsBarProps) {
  return (
    <div data-slot="seats-bar" className={cn("flex flex-col gap-2", className)} {...props}>
      <p className="flex flex-wrap justify-between gap-x-3 type-body-m">
        <span className="text-text-primary tabular-nums">{taken}</span>
        <span className="text-text-secondary tabular-nums">{free}</span>
      </p>
      <div aria-hidden className="flex h-3 gap-0-5 overflow-hidden rounded-full bg-bg-subtle">
        {types.map(({ id, quantity }) => (
          <span
            key={id}
            className="seats-stretch shrink-0"
            style={{ flexBasis: `${Math.min(100, (quantity / capacity) * 100)}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export { AddTicketType, SeatsBar, TicketTypeButton, TicketTypePreview };
