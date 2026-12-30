import { Check, ChevronRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

/** Whether the row has an entry to tell, and what it is. */
export type ParticipantEntry =
  { state: "hidden" } | { state: "missing"; label: string } | { state: "entered"; at: string };

type ParticipantRowProps = Omit<ComponentProps<"button">, "name" | "type"> & {
  /** The letter that opens a new part of the list, in the table; the phone has it over the row. */
  initial?: string | undefined;
  name: ReactNode;
  email: ReactNode;
  ticketType: ReactNode;
  code: ReactNode;
  purchase: ReactNode;
  entry: ParticipantEntry;
  /** Has just gone in. */
  arrived?: boolean;
};

/**
 * Figma: Participante (746:33603), Formato = Desktop · Celular and Entrada = Antes · Não entrou · Entrou.
 * The whole row opens the person. Inside a `room`.
 */
function ParticipantRow({
  initial,
  name,
  email,
  ticketType,
  code,
  purchase,
  entry,
  arrived = false,
  className,
  ...props
}: ParticipantRowProps) {
  return (
    <button
      type="button"
      data-slot="participant"
      data-entry={entry.state}
      className={cn(
        "participant-columns min-h-16 w-full cursor-pointer rounded-md text-left outline-none beside:px-4 beside:hover:bg-bg-subtle",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
        arrived && "participant-arrive",
        className,
      )}
      {...props}
    >
      <span aria-hidden className="hidden type-heading-h4 text-text-accent beside:block">
        {initial}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate type-body-m-strong text-text-primary">{name}</span>
        <span className="hidden truncate type-body-s text-text-secondary beside:block">
          {email}
        </span>
        <span className="truncate type-body-s text-text-secondary beside:hidden">
          {ticketType} · {code}
        </span>
      </span>
      <span className="hidden min-w-0 flex-col beside:flex">
        <span className="truncate type-body-m text-text-primary">{ticketType}</span>
        <span className="truncate type-body-s text-text-secondary tabular-nums">{code}</span>
      </span>
      <span className="hidden type-body-m text-text-secondary tabular-nums beside:block">
        {purchase}
      </span>
      {entry.state === "hidden" ? null : entry.state === "entered" ? (
        <span className="flex items-center gap-2 type-body-m-strong text-text-success tabular-nums">
          <Check aria-hidden className="size-icon-sm shrink-0" />
          <span className="sr-only">Entrou às </span>
          {entry.at}
        </span>
      ) : (
        <span className="type-body-m text-text-tertiary">{entry.label}</span>
      )}
      <ChevronRight aria-hidden className="size-icon-sm text-icon-secondary beside:size-icon-md" />
    </button>
  );
}

export { ParticipantRow, type ParticipantRowProps };
