import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { CoverTint } from "@access/ui/components/event-cover";
import { cn } from "@access/ui/lib/utils";

type HolderTicketState = "empty" | "open" | "ready";

type HolderTicketProps = Omit<ComponentProps<"div">, "children"> & {
  state: HolderTicketState;
  /** Its place in the order, on the stub. */
  number: number;
  /** Who uses it, as it is typed; "Ingresso 2" or "Nome de quem vai" while there is no name. */
  name: string;
  named: boolean;
  /** The ticket's type, or the holder's e-mail when ready. */
  detail: string;
  /** Names the closed ticket for a screen reader: "Editar o ingresso 1, Marina Alves". */
  openLabel: string;
  onOpen: () => void;
  /** The holder's fields, in the open one. */
  children?: ReactNode;
};

/**
 * Figma: Ingresso do titular (722:45), Estado = Vazio · Preenchendo · Pronto. A ticket of the order
 * waiting for its name: one is open at a time and grows to show the fields (holders.css).
 */
function HolderTicket({
  state,
  number,
  name,
  named,
  detail,
  openLabel,
  onOpen,
  className,
  children,
  ...props
}: HolderTicketProps) {
  const open = state === "open";
  const stub = (
    <>
      <span
        aria-hidden
        className={cn(
          "w-5 shrink-0 text-center type-heading-h3",
          state === "empty" ? "text-text-tertiary" : "text-text-primary",
        )}
      >
        {number}
      </span>
      <span aria-hidden className="holder-perforation" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          data-slot="holder-name"
          className={cn(
            "type-heading-h3 wrap-anywhere transition-colors duration-(--duration-troca)",
            named ? "text-text-primary" : "text-text-tertiary",
          )}
        >
          {name}
        </span>
        <span className="truncate type-body-m text-text-secondary">{detail}</span>
      </span>
    </>
  );
  const head = "flex w-full items-center gap-3 p-4 text-left";
  return (
    <div
      data-slot="holder-ticket"
      data-state={state}
      className={cn(
        "holder-ticket relative isolate overflow-hidden rounded-xl border bg-bg-surface transition-colors duration-(--duration-troca)",
        open ? "border-border-strong" : "border-border-subtle",
        className,
      )}
      {...props}
    >
      {open ? (
        <>
          <CoverTint src={null} />
          <div className={head}>{stub}</div>
        </>
      ) : (
        <button
          type="button"
          aria-label={openLabel}
          onClick={onOpen}
          className={cn(
            head,
            "cursor-pointer rounded-xl outline-none hover:bg-glass-lens focus-visible:inset-ring-2 focus-visible:inset-ring-border-accent",
          )}
        >
          {stub}
          {state === "ready" ? (
            <span className="flex size-status-m shrink-0 items-center justify-center rounded-full bg-bg-success-subtle text-icon-success">
              <Check aria-hidden className="size-icon-sm" />
            </span>
          ) : (
            <span aria-hidden className="shrink-0 type-body-m-strong text-text-accent">
              Preencher
            </span>
          )}
        </button>
      )}
      {open ? (
        <div className="holder-fields">
          <div className="min-h-0 overflow-hidden px-4 pb-4">{children}</div>
        </div>
      ) : null}
    </div>
  );
}

type HolderRowProps = Omit<ComponentProps<"li">, "children"> & {
  number: number;
  name: string;
  detail: string;
  /** "Editar". */
  action: ReactNode;
};

/** Figma: Linha de titular (722:51), in the review of the order; a line divides it from the one above. */
function HolderRow({ number, name, detail, action, className, ...props }: HolderRowProps) {
  return (
    <li
      data-slot="holder-row"
      className={cn(
        "flex items-center gap-3 border-t border-border-subtle py-3 first:border-t-0",
        className,
      )}
      {...props}
    >
      <span aria-hidden className="w-4 shrink-0 type-heading-h4 text-text-tertiary">
        {number}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-body-m-strong wrap-anywhere text-text-primary">{name}</span>
        <span className="type-body-s wrap-anywhere text-text-secondary">{detail}</span>
      </span>
      {action}
    </li>
  );
}

export { HolderRow, HolderTicket, type HolderTicketProps, type HolderTicketState };
