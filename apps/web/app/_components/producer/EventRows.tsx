"use client";

import { Button } from "@access/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@access/ui/components/dropdown-menu";
import { EventArt } from "@access/ui/components/event-preview";
import { Progress } from "@access/ui/components/progress";
import { Status } from "@access/ui/components/status";
import { Tooltip, TooltipContent, TooltipTrigger } from "@access/ui/components/tooltip";
import { Check, Ellipsis, ExternalLink, Link as LinkIcon, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useRef, useState } from "react";

import type { ProducerEvent } from "../../_lib/api/producer";
import { copyLinkLabels, useCopy } from "../../_lib/copy";
import { categoryIcons } from "../../_lib/event-categories";
import { formatShortPrice, formatTicketDateTime } from "../../_lib/format";
import { eventHref, publicEventPath } from "../../_lib/producer/event-flow";
import { questionScene } from "../../_lib/producer/question-scene";
import { eventPlace, eventStatus, hasPublicPage, soldPercent } from "../../_lib/producer/events";
import { formatCount } from "../../_lib/producer/ticket-types";

/**
 * Figma: Ações do evento (410:3081), from the row's "⋯": Editar, and for a published event Ver
 * página and Copiar link, which turns into "Link copiado" (410:16610) before the menu closes.
 */
function EventActions({ event }: { event: ProducerEvent }) {
  const [open, setOpen] = useState(false);
  const publicPath = publicEventPath(event.slug);
  const { state: copyState, copy, reset } = useCopy(null);
  const copied = copyState === "copied";

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setOpen(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          reset();
        }
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-s" aria-label={`Ações de ${event.name}`}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Ações do evento</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-menu">
        <DropdownMenuItem asChild>
          <Link href={eventHref(event.id)}>
            <Pencil aria-hidden />
            Editar
          </Link>
        </DropdownMenuItem>
        {hasPublicPage(event) ? (
          <>
            <DropdownMenuItem asChild>
              <a href={publicPath} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden />
                Ver página
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(selection) => {
                // Stays open to say the link was copied.
                selection.preventDefault();
                copy(`${window.location.origin}${publicPath}`);
              }}
            >
              {copied ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
              {copyLinkLabels[copyState]}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A click that only opens the event here: not a new tab, nor a download. */
const opensHere = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * Figma: Evento na lista (678:561), Largura = Desktop · Celular, Estado = À venda · Rascunho (SPEC-015
 * C12). The event by its poster: when and where it is, what it sold over its capacity and the revenue; a
 * draft, and an event that is over, say what they are. The whole row opens the event, and the poster grows
 * into its page.
 */
function EventRow({ event, now }: { event: ProducerEvent; now: Date }) {
  const router = useRouter();
  const poster = useRef<HTMLSpanElement>(null);
  const href = eventHref(event.id);
  const status = eventStatus(event, now);
  const place = eventPlace(event);
  const when = formatTicketDateTime(event.startsAt);
  const Icon = event.category === null ? null : categoryIcons[event.category];
  const onSale = status !== "draft";

  return (
    <li className="group/row relative flex items-center gap-4 rounded-xl transition-colors duration-(--duration-troca) hover:bg-bg-subtle md:-mx-3 md:gap-6 md:p-3">
      <span
        ref={poster}
        className="w-24 shrink-0 overflow-hidden rounded-md md:w-column-m md:rounded-lg"
      >
        <EventArt src={event.coverUrl} icon={Icon === null ? null : <Icon />} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 beside:flex-row beside:items-center beside:gap-6">
        <div className="flex min-w-0 flex-col gap-0-5 md:gap-1 beside:flex-1">
          <Link
            href={href}
            prefetch
            className="truncate type-body-l-strong text-text-primary outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:inset-ring-2 focus-visible:after:inset-ring-border-accent beside:type-heading-h3"
            onClick={(click) => {
              if (opensHere(click)) {
                click.preventDefault();
                questionScene(() => router.push(href), { touched: poster.current });
              }
            }}
          >
            {event.name}
          </Link>
          <p className="truncate type-body-m text-text-secondary">
            {when}
            {place === null ? null : <span className="hidden md:inline"> · {place}</span>}
          </p>
        </div>
        <div className="flex flex-col gap-2 beside:w-column-xl beside:shrink-0">
          {onSale ? (
            <>
              <p className="flex items-center justify-between gap-2 type-body-m text-text-secondary tabular-nums">
                {formatCount(event.soldTickets)} de {formatCount(event.capacity)} vendidos
                {status === "published" ? null : <Status status={status} />}
              </p>
              <Progress value={soldPercent(event)} aria-label="Vendidos" />
            </>
          ) : (
            <Status status={status} size="m" />
          )}
        </div>
        <div className="hidden w-column-s shrink-0 text-right beside:block">
          {onSale ? (
            <>
              <p className="type-body-l-strong text-text-primary tabular-nums">
                {formatShortPrice(event.salesCents)}
              </p>
              <p className="type-body-s text-text-secondary">em vendas</p>
            </>
          ) : null}
        </div>
      </div>
      {/* Above the row's link, so the menu opens instead of the event. */}
      <div className="relative z-10 hidden md:block">
        <EventActions event={event} />
      </div>
    </li>
  );
}

export function EventRows({ events, label }: { events: readonly ProducerEvent[]; label: string }) {
  const now = new Date();
  return (
    <ul aria-label={label} className="room flex flex-col gap-5 md:gap-1">
      {events.map((event) => (
        <EventRow key={event.id} event={event} now={now} />
      ))}
    </ul>
  );
}
