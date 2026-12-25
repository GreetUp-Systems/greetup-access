"use client";

import { cn } from "@access/ui/lib/utils";

import type { PublicTicketType } from "../../_lib/api/events";
import { formatAvailability, formatPrice } from "../../_lib/format";

/**
 * Figma: Opção de ingresso (646:3878), Estado = Padrão · Escolhida · Esgotada. One choice among the
 * types (a radio group), a card each: the selected one takes the outline of the accent; a sold-out
 * type says "Esgotado" and cannot be chosen.
 */
export function TicketTypeList({
  types,
  selectedId,
  onSelect,
  className,
}: {
  types: readonly PublicTicketType[];
  selectedId: string | null;
  onSelect: (type: PublicTicketType) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Tipos de ingresso"
      className={cn("flex flex-col gap-2-5", className)}
    >
      {types.map((type) => {
        const soldOut = type.available <= 0;
        return (
          <button
            key={type.id}
            type="button"
            role="radio"
            aria-checked={type.id === selectedId}
            disabled={soldOut}
            onClick={() => onSelect(type)}
            className={cn(
              "flex min-h-16 w-full shrink-0 cursor-pointer items-center gap-3 rounded-lg border border-border-subtle bg-bg-subtle px-4 py-2-5 text-left text-text-primary outline-none",
              "transition duration-(--duration-troca) motion-reduce:transition-none",
              "hover:border-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
              "aria-checked:border-border-accent aria-checked:bg-glass-tint-accent aria-checked:inset-ring aria-checked:inset-ring-border-accent",
              "disabled:pointer-events-none disabled:text-text-tertiary",
            )}
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0-5">
              <span className="type-body-l-strong">{type.name}</span>
              <span className={cn("type-body-s", !soldOut && "text-text-secondary")}>
                {formatAvailability(type.available)}
              </span>
            </span>
            <span className="shrink-0 type-body-l-strong whitespace-nowrap tabular-nums">
              {formatPrice(type.priceCents)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
