"use client";

import { Button } from "@access/ui/components/button";
import { QrPlate } from "@access/ui/components/qr-plate";
import { cn } from "@access/ui/lib/utils";
import { Maximize2 } from "lucide-react";

import type { TicketView } from "../../_lib/api/tickets";
import { ticketCode, ticketState } from "../../_lib/site/tickets";
import type { TicketDetailState } from "./MyTickets";

/**
 * Figma: Canhoto of the opened ticket (660:652, Estado = Válido · Emitindo · Cancelado). One ticket of
 * the event: its QR code, which opens it at the door (M23), its code and its type. The QR comes from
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
    <div className="flex h-full flex-col items-center gap-1 px-5 pt-5 text-center">
      {state === "cancelled" ? (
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
