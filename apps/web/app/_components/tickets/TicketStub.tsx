"use client";

import { Button } from "@access/ui/components/button";
import { QrPlate } from "@access/ui/components/qr-plate";
import { cn } from "@access/ui/lib/utils";
import { Check, Maximize2 } from "lucide-react";
import { useRef, useState } from "react";

import type { TicketView } from "../../_lib/api/tickets";
import { canChangeHolder, enteredAt, ticketCode, ticketState } from "../../_lib/site/tickets";
import { useNow } from "../../_lib/use-now";
import { ChangeHolder } from "./ChangeHolder";
import type { TicketDetailState } from "./MyTickets";

/**
 * Figma: Canhoto of the opened ticket (660:652, Estado = Com titular · Válido · Emitindo · Utilizado ·
 * Cancelado). One ticket of the event: who uses it, its QR code, which opens it at the door (M23), its
 * code and its type. Once used, the entry takes the code's place (SPEC-009 §9). The QR comes from
 * the ticket read on its own, never from the list, and only for a valid ticket of an event that was
 * not cancelled (M3); while it is read or issued, the plate waits with the Arco.
 */
export function TicketStub({
  ticket,
  detail,
  position,
  onShow,
  onRetry,
}: {
  /** The latest of the ticket: read on its own when it was, from the list otherwise. */
  ticket: TicketView;
  detail: TicketDetailState | undefined;
  /** From 1, among the tickets of the event. */
  position: number;
  onShow: (plate: HTMLElement) => void;
  onRetry: () => void;
}) {
  const state = ticketState(ticket);
  const token = state === "valid" && detail?.status === "ready" ? detail.ticket.qrToken : null;
  const failed = state === "valid" && detail?.status === "failed";
  const code = ticketCode(ticket);

  return (
    <div className="flex h-full flex-col items-center gap-1 px-5 py-5 text-center">
      {ticket.holderName === null ? null : <HolderLine ticket={ticket} name={ticket.holderName} />}
      {state === "used" ? (
        <div className="flex size-qr-plate flex-col items-center justify-center gap-3 rounded-lg bg-bg-success-subtle">
          <span
            aria-hidden
            className="flex size-control-lg items-center justify-center rounded-full bg-bg-success text-text-on-accent [&_svg]:size-icon-lg"
          >
            <Check />
          </span>
          <span className="flex flex-col">
            <span className="type-heading-h4 text-text-success">Utilizado</span>
            <span className="type-body-m text-text-primary tabular-nums">{enteredAt(ticket)}</span>
          </span>
        </div>
      ) : state === "cancelled" ? (
        <div className="flex size-qr-plate items-center justify-center rounded-lg border border-border-danger bg-bg-danger-subtle text-text-danger">
          <span className="-rotate-12 rounded-md border-2 border-current px-3 py-2 type-heading-h4">
            Cancelado
          </span>
        </div>
      ) : failed ? (
        <div className="flex size-qr-plate flex-col items-center justify-center gap-4 rounded-lg border border-border-subtle bg-bg-surface p-4">
          <p className="type-body-m text-text-secondary">
            Não deu para ler o ingresso. Confira a internet.
          </p>
          <Button variant="inverse" onClick={onRetry}>
            Tentar de novo
          </Button>
        </div>
      ) : token === null ? (
        <QrPlate state="loading" label="" />
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          data-door-piece
          aria-label={`Mostrar o QR Code do ingresso ${position} em tela cheia`}
          onClick={(click) => onShow(click.currentTarget)}
          className={cn(
            "relative cursor-pointer rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
            "transition-transform duration-(--duration-troca) active:scale-95 motion-reduce:transition-none",
          )}
        >
          <QrPlate state="code" value={token} entering label={`QR Code do ingresso ${code}`} />
          <span
            aria-hidden
            className="absolute -right-2 -bottom-2 flex size-control-sm items-center justify-center rounded-full border border-glass-rim bg-glass-solid text-icon-primary"
          >
            <Maximize2 className="size-icon-sm" />
          </span>
        </button>
      )}
      <span className="mt-3 type-mono-l">{code}</span>
      <span className="max-w-full truncate type-body-m-strong">{ticket.ticketType.name}</span>
      <span className="type-body-s text-text-secondary">
        {state === "cancelled" ? (
          "Fale com quem organiza sobre o reembolso."
        ) : state === "issuing" ? (
          "Pix confirmado. Leva alguns segundos."
        ) : state === "used" ? (
          "Cada ingresso vale uma entrada."
        ) : (
          <>
            <span className="md:hidden">Toque no código para mostrar na entrada.</span>
            <span className="hidden md:inline">Cada ingresso vale uma entrada.</span>
          </>
        )}
      </span>
    </div>
  );
}

/** Figma: Titular, over the code: the name for the document at the door, and "Trocar" (T8). */
function HolderLine({ ticket, name }: { ticket: TicketView; name: string }) {
  const now = useNow();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [changing, setChanging] = useState(false);
  // How many times it changed here: the name lights up, and a screen reader hears it.
  const [changes, setChanges] = useState(0);
  return (
    <div className="flex w-full items-center gap-3 pb-4 text-left">
      <p
        key={changes}
        className={cn("flex min-w-0 flex-1 flex-col rounded-md", changes > 0 && "part-changed")}
      >
        <span className="type-body-s text-text-secondary">Titular</span>
        <span className="type-heading-h3 wrap-anywhere">{name}</span>
      </p>
      {canChangeHolder(ticket, now) ? (
        <Button
          ref={buttonRef}
          variant="secondary"
          size="s"
          aria-haspopup="dialog"
          aria-label={`Trocar titular, ${name}`}
          onClick={() => setChanging(true)}
        >
          Trocar
        </Button>
      ) : null}
      {/* It stays while open, even when the ticket has just gone in: the window says so. */}
      {changing || canChangeHolder(ticket, now) ? (
        <ChangeHolder
          ticket={ticket}
          open={changing}
          onClose={() => setChanging(false)}
          returnFocus={() => buttonRef.current?.focus({ preventScroll: true })}
          onChanged={() => setChanges((count) => count + 1)}
        />
      ) : null}
      <span role="status" className="sr-only">
        {changes === 0 ? "" : `Titular trocado: ${name}. O QR Code é novo.`}
      </span>
    </div>
  );
}
