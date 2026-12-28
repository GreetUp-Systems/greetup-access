"use client";

import { ArchLoader } from "@access/ui/components/arch-loader";
import { Button } from "@access/ui/components/button";
import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
} from "@access/ui/components/carousel";
import { Dialog, DialogClose, DialogTitle } from "@access/ui/components/dialog";
import { DialogDoor, type DoorOrigin } from "@access/ui/components/dialog-door";
import { QrCode } from "@access/ui/components/qr-code";
import { Check, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import type { TicketView } from "../../_lib/api/tickets";
import {
  enteredAt,
  type EventTickets,
  ticketCode,
  ticketPosition,
  ticketsHeading,
  ticketState,
} from "../../_lib/site/tickets";
import { useWakeLock } from "../../_lib/use-wake-lock";
import { useMyTickets } from "./MyTickets";
import { useEntering } from "./useIssuing";

/** Opens the QR codes of an event at the door, from the piece that was touched. */
export function useTicketDoor() {
  const [opened, setOpened] = useState<{ index: number; from: DoorOrigin } | null>(null);
  const [open, setOpen] = useState(false);
  const pieceRef = useRef<HTMLElement | null>(null);
  return {
    open,
    opened,
    show: (piece: HTMLElement, index: number): void => {
      pieceRef.current = piece;
      setOpened({ index, from: piece.getBoundingClientRect() });
      setOpen(true);
    },
    close: (): void => setOpen(false),
    giveFocusBack: (): void => {
      const piece = pieceRef.current;
      // Another ticket came into view meanwhile: the focus goes to its code.
      const pieces =
        piece?.closest("[inert]") == null
          ? []
          : [
              ...(piece.closest("article")?.querySelectorAll<HTMLElement>("[data-door-piece]") ??
                []),
            ];
      const inView = pieces.find((other) => other.closest("[inert]") === null);
      (inView ?? piece)?.focus({ preventScroll: true });
    },
  };
}

/**
 * Figma: Na entrada (663:6749, 663:6769; SPEC-014 M23): the QR code alone, large and on a light screen
 * that stays on, for the reader at the door; the event's other tickets are a swipe away. As soon as it
 * is read, the code gives place to "Bom evento!" (731:8365, 731:8388; SPEC-009 §9). Only for tickets
 * of an event that is not cancelled; the one being issued waits with the Arco.
 */
export function TicketDoor({
  door,
  group,
  onSelect,
}: {
  door: ReturnType<typeof useTicketDoor>;
  group: EventTickets;
  /** The ticket in view changed, for the screen under it to follow. */
  onSelect?: (index: number) => void;
}) {
  const { event, tickets } = group;
  const { details, readTickets } = useMyTickets();
  const [index, setIndex] = useState(0);
  const awake = useWakeLock(door.open);
  const ids = tickets.map((ticket) => ticket.id).join(",");

  // From the list, on the day, the codes were not read yet.
  useEffect(() => {
    if (door.open) {
      readTickets(ids.split(","));
    }
  }, [door.open, ids, readTickets]);

  const latest = (ticket: TicketView): TicketView => {
    const detail = details[ticket.id];
    return detail?.status === "ready" ? detail.ticket : ticket;
  };
  const listed = tickets[index] ?? tickets[0];
  const inView = listed === undefined ? undefined : latest(listed);
  useEntering(door.open ? (inView ?? null) : null);
  const entered = inView !== undefined && ticketState(inView) === "used";
  const others = tickets.some((ticket) => ticketState(latest(ticket)) === "valid");
  const start = door.opened?.index ?? 0;
  useEffect(() => setIndex(start), [start, door.open]);

  return (
    <Dialog open={door.open} onOpenChange={(open) => (open ? undefined : door.close())}>
      <DialogDoor
        from={door.opened?.from ?? null}
        aria-describedby={undefined}
        className="gap-4 px-4 pt-3 pb-8 md:px-8 md:pt-6"
        onCloseAutoFocus={(closing) => {
          closing.preventDefault();
          door.giveFocusBack();
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="truncate type-body-l-strong">{event.name}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DialogClose>
        </div>
        <DoorCodes
          key={`${ids}:${start}`}
          start={start}
          label={ticketsHeading(tickets.length)}
          onSelect={(next) => {
            setIndex(next);
            onSelect?.(next);
          }}
          caption={
            <>
              {ticketPosition(index, tickets.length)}
              {inView === undefined ? null : (
                <span className="sr-only">, {ticketCode(inView)}</span>
              )}
            </>
          }
          hint={
            entered
              ? others
                ? "Passe para o próximo ingresso."
                : "Pode guardar o celular."
              : `Aproxime o código do leitor.${awake ? " A tela fica acesa." : ""}`
          }
        >
          {tickets.map((ticket, position) => {
            const detail = details[ticket.id];
            const shown = latest(ticket);
            const token = detail?.status === "ready" ? detail.ticket.qrToken : null;
            return (
              <CarouselItem
                key={ticket.id}
                aria-label={ticketPosition(position, tickets.length)}
                className="flex flex-col items-center justify-center gap-6 text-center"
              >
                <div className="door-code flex aspect-square items-center justify-center">
                  {ticketState(shown) === "used" ? (
                    <div role="status" className="flex flex-col items-center gap-4">
                      <span
                        aria-hidden
                        className="plate-pop flex size-state-circle items-center justify-center rounded-full bg-bg-success text-text-on-accent [&_svg]:size-icon-xl"
                      >
                        <Check />
                      </span>
                      <span className="type-heading-h1">Bom evento!</span>
                      <span className="type-body-l text-text-secondary tabular-nums">
                        {enteredAt(shown)}
                      </span>
                    </div>
                  ) : token !== null && ticketState(shown) === "valid" ? (
                    <QrCode
                      value={token}
                      label={`QR Code do ingresso ${ticketCode(shown)}`}
                      className="size-full"
                    />
                  ) : detail?.status === "failed" ? (
                    <div className="flex flex-col items-center gap-4">
                      <p className="type-body-m text-text-secondary">
                        Não deu para ler o ingresso. Confira a internet.
                      </p>
                      <Button variant="inverse" onClick={() => readTickets([ticket.id])}>
                        Tentar de novo
                      </Button>
                    </div>
                  ) : (
                    <ArchLoader size="l" />
                  )}
                </div>
                <span className="flex flex-col items-center gap-1">
                  <span className="type-mono-l">{ticketCode(shown)}</span>
                  <span className="type-body-m text-text-secondary">{shown.ticketType.name}</span>
                </span>
              </CarouselItem>
            );
          })}
        </DoorCodes>
      </DialogDoor>
    </Dialog>
  );
}

/** The codes side by side, with where the person is among them and what to do. */
function DoorCodes({
  start,
  label,
  onSelect,
  caption,
  hint,
  children,
}: {
  start: number;
  label: string;
  onSelect: (index: number) => void;
  caption: ReactNode;
  hint: string;
  children: ReactNode;
}) {
  const [opts] = useState(() => ({ startIndex: start }));
  return (
    <Carousel
      opts={opts}
      onSelectedIndexChange={onSelect}
      aria-label={label}
      className="flex min-h-0 flex-1 flex-col justify-center gap-6 *:data-[slot=carousel-content]:flex *:data-[slot=carousel-content]:flex-1"
    >
      <CarouselContent className="min-w-0 flex-1 items-center">{children}</CarouselContent>
      <div className="flex flex-col items-center gap-3 type-body-m text-text-secondary">
        <p aria-live="polite" className="flex items-center gap-3">
          <CarouselDots />
          <span>{caption}</span>
        </p>
        <p data-slot="door-hint" className="text-center">
          {hint}
        </p>
      </div>
    </Carousel>
  );
}
