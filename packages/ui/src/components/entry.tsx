import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Progress } from "@access/ui/components/progress";
import { cn } from "@access/ui/lib/utils";

/** Figma: Entrada na lista (714:23): who went in, by name, or by the ticket's code without one. */
function EntryItem({
  name,
  code,
  ticketType,
  time,
  isNew = false,
  className,
  ...props
}: Omit<ComponentProps<"li">, "children"> & {
  /** Figma: Titular. */
  name?: string | null;
  code: string;
  ticketType: string;
  time: string;
  /** Just arrived: it stands out for a moment. */
  isNew?: boolean;
}) {
  return (
    <li
      data-slot="entry-item"
      className={cn(
        "flex items-center gap-3 rounded-md py-2-5 not-first:border-t not-first:border-border-subtle",
        isNew && "sale-row",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className="flex size-control-sm shrink-0 items-center justify-center rounded-full bg-bg-success-subtle text-icon-success [&_svg]:size-icon-sm"
      >
        <Check />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        {name == null ? (
          <span className="type-mono-m text-text-primary">{code}</span>
        ) : (
          <span className="truncate type-body-m-strong text-text-primary">{name}</span>
        )}
        <span className="truncate type-body-s text-text-tertiary">
          {name == null ? ticketType : `${code} · ${ticketType}`}
        </span>
      </span>
      <span className="type-body-m text-text-secondary tabular-nums">{time}</span>
    </li>
  );
}

/** Figma: Contagem por tipo (714:31), Mostrar barra: off before the door opens. */
function TicketTypeCount({
  name,
  count,
  percent,
}: {
  name: string;
  count: string;
  /** 0 to 100, for the bar. */
  percent?: number;
}) {
  return (
    <li data-slot="ticket-type-count" className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate type-body-m-strong text-text-primary">{name}</span>
        <span className="shrink-0 type-body-m text-text-secondary tabular-nums">{count}</span>
      </span>
      {percent === undefined ? null : <Progress value={percent} aria-hidden className="h-1" />}
    </li>
  );
}

/** Figma: Ingresso a conferir (714:57): a ticket found by its code, in label and value lines. */
function TicketCheck({ className, ...props }: ComponentProps<"dl">) {
  return (
    <dl
      data-slot="ticket-check"
      className={cn("flex flex-col gap-3 rounded-lg bg-bg-subtle p-4", className)}
      {...props}
    />
  );
}

function TicketCheckLine({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="shrink-0 type-body-m text-text-secondary">{label}</dt>
      <dd
        className={cn(
          "min-w-0 text-right wrap-anywhere type-body-m-strong text-text-primary",
          className,
        )}
      >
        {children}
      </dd>
    </div>
  );
}

export { EntryItem, TicketCheck, TicketCheckLine, TicketTypeCount };
