import { Pencil } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

type EventPartProps = Omit<ComponentProps<"button">, "children" | "value"> & {
  /** Without it, the part is the event's title or a text. */
  icon?: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  /** The detail says what is missing to publish. */
  missing?: boolean;
  /** It has just been changed: it lights up for a moment. */
  changed?: boolean;
  /** A cancelled event is not edited: the part is only read. */
  readOnly?: boolean;
};

/**
 * Figma: Parte do evento (677:400), Tipo = Título · Linha, Estado = Padrão · Hover · Falta. A part of
 * the event's page, edited by touching it: the pencil is always in sight. Its name for a screen reader
 * comes in the aria-label.
 */
function EventPart({
  icon,
  value,
  detail,
  missing = false,
  changed = false,
  readOnly = false,
  className,
  ...props
}: EventPartProps) {
  const words = (
    <>
      {icon === undefined ? null : (
        <span aria-hidden className="mt-0-5 flex shrink-0 text-icon-secondary [&_svg]:size-icon-md">
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0-5">
        <span className="type-body-l-strong wrap-anywhere text-text-primary">{value}</span>
        {detail === undefined ? null : (
          <span
            className={cn(
              "type-body-m wrap-anywhere whitespace-pre-line",
              missing ? "text-text-warning" : "text-text-secondary",
            )}
          >
            {detail}
          </span>
        )}
      </span>
    </>
  );
  const layout = "flex w-full items-start gap-4 px-4 py-3 text-left";
  if (readOnly) {
    return (
      <div data-slot="event-part" className={cn(layout, className)}>
        {words}
      </div>
    );
  }
  return (
    <button
      type="button"
      data-slot="event-part"
      className={cn(
        layout,
        "group/part cursor-pointer rounded-lg transition-colors duration-(--duration-troca) outline-none hover:bg-glass-lens focus-visible:inset-ring-2 focus-visible:inset-ring-border-accent active:bg-glass-lens",
        changed && "part-changed",
        className,
      )}
      {...props}
    >
      {words}
      <Pencil
        aria-hidden
        className="mt-1 size-icon-sm shrink-0 text-icon-secondary group-hover/part:text-icon-primary"
      />
    </button>
  );
}

export { EventPart };
