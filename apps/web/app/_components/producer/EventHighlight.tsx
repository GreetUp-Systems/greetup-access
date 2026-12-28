"use client";

import { ArchProgress } from "@access/ui/components/arch-progress";
import { Button } from "@access/ui/components/button";
import { CoverLight, CoverPoster } from "@access/ui/components/event-cover";
import { cn } from "@access/ui/lib/utils";
import { Calendar, Check, ExternalLink, Link as LinkIcon, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import type { ProducerEvent } from "../../_lib/api/producer";
import { copyLinkLabels, useCopy } from "../../_lib/copy";
import {
  formatClock,
  formatDaysUntil,
  formatReais,
  formatShortDateTime,
  formatShortPrice,
} from "../../_lib/format";
import {
  doorPath,
  enteredPercent,
  type EventWithDoor,
  readerPath,
} from "../../_lib/producer/entry";
import { soldPercent } from "../../_lib/producer/events";
import { useCountUp } from "../../_lib/use-count-up";
import { DashboardCard } from "./DashboardCard";
import { DoorOpen } from "./entry/EventDoor";
import { useEntry } from "./entry/useEntry";

const newEventHref = "/producer/events/new";

/** Figma: Próximo evento (643:552): the whole cover, its light around it, and what it is. */
function HighlightCard({
  label,
  tag,
  event,
  until,
  className,
  children,
}: {
  label: string;
  /** In the label's place, on the screen. */
  tag?: ReactNode;
  event: ProducerEvent;
  /** "Em 6 dias"; a draft has none. */
  until?: string;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "relative isolate flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-surface p-3",
        className,
      )}
    >
      <CoverLight src={event.coverUrl} />
      <CoverPoster src={event.coverUrl} />
      <div className="flex flex-col gap-1 px-2 pt-4">
        <div className="flex items-center justify-between gap-2">
          {tag ?? <span className="type-body-m text-text-secondary">{label}</span>}
          {until === undefined ? null : (
            <span className="type-body-m-strong text-text-primary">{until}</span>
          )}
        </div>
        <h2 className="type-heading-h3 text-text-primary">{event.name}</h2>
        <p className="truncate type-body-m text-text-secondary">
          {[formatShortDateTime(event.startsAt), event.venueName]
            .filter((part) => part !== null && part !== "")
            .join(" · ")}
        </p>
      </div>
      {children}
    </section>
  );
}

function Figure({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="type-body-s text-text-tertiary">{label}</dt>
      <dd className={cn("type-body-m-strong text-text-primary tabular-nums", className)}>
        {children}
      </dd>
    </div>
  );
}

/**
 * The published event that starts next: how far it is, the brand's arch filling with what it sold,
 * and its link to copy or open (SPEC-015 L2). `paused` is Estado = Vendas pausadas.
 */
export function NextEventCard({
  event,
  now,
  paused,
}: {
  event: ProducerEvent;
  now: Date;
  paused: boolean;
}) {
  const { state: copyState, copy } = useCopy();
  const percent = soldPercent(event);
  const percentShown = useCountUp(percent);
  const soldShown = useCountUp(event.soldTickets);
  const salesShown = useCountUp(event.salesCents);

  return (
    <HighlightCard
      label="Próximo evento"
      event={event}
      until={formatDaysUntil(event.startsAt, now)}
    >
      <div className="mt-auto flex items-center gap-5 px-2 pt-2 pb-4">
        <ArchProgress
          value={percent}
          reading={`${percentShown}%`}
          caption="vendido"
          aria-label="Vendidos"
        />
        <dl className="flex min-w-0 flex-1 flex-col gap-2-5">
          <Figure label="Ingressos">
            {soldShown} de {event.capacity}
          </Figure>
          <Figure label="Vendas">
            {/* Whole reais on the way, and then the exact amount. */}
            {salesShown === event.salesCents
              ? formatShortPrice(salesShown)
              : `R$ ${formatReais(salesShown)}`}
          </Figure>
          {paused ? (
            <Figure label="Agora" className="text-text-danger">
              Vendas pausadas
            </Figure>
          ) : null}
        </dl>
      </div>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="min-w-0 flex-1"
          iconLeft={copyState === "copied" ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
          onClick={() => copy(`${window.location.origin}/e/${event.slug}`)}
        >
          {copyLinkLabels[copyState]}
        </Button>
        <Button asChild variant="ghost" className="min-w-0 flex-1">
          <a href={`/e/${event.slug}`} target="_blank" rel="noreferrer">
            Ver página
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </div>
    </HighlightCard>
  );
}

/**
 * Figma: Próximo evento, Estado = Porta aberta (731:1667): on the day, who went in takes the place of
 * the sales, and the reader is one touch away (SPEC-009 §9).
 */
export function OpenDoorCard({ event, now }: { event: EventWithDoor; now: Date }) {
  const { entry } = useEntry(event.id, true);
  const percent = entry === null ? 0 : enteredPercent(entry);
  const percentShown = useCountUp(Math.round(percent));
  const started = new Date(event.startsAt).getTime() <= now.getTime();

  return (
    <HighlightCard
      label="Porta aberta"
      tag={<DoorOpen open />}
      event={event}
      until={started ? "Agora" : formatDaysUntil(event.startsAt, now)}
    >
      <div className="mt-auto flex items-center gap-5 px-2 pt-2 pb-4">
        <ArchProgress
          value={percent}
          reading={entry === null ? "" : `${percentShown}%`}
          caption="entraram"
          aria-label="Entraram"
        />
        <dl className="flex min-w-0 flex-1 flex-col gap-2-5">
          <Figure label="Entraram">
            {entry === null ? "…" : `${entry.entered} de ${entry.sold}`}
          </Figure>
          <Figure label="Última entrada">
            {entry === null
              ? "…"
              : entry.lastEntryAt === null
                ? "Ninguém ainda"
                : formatClock(entry.lastEntryAt)}
          </Figure>
        </dl>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="inverse" className="min-w-0 flex-1">
          <Link href={readerPath(event.id)}>Ler ingressos</Link>
        </Button>
        <Button asChild variant="ghost" className="min-w-0 flex-1">
          <Link href={doorPath(event.id)}>Ver entrada</Link>
        </Button>
      </div>
    </HighlightCard>
  );
}

/** Figma: Próximo evento, Estado = Rascunho: the draft to go on with, and another one to start. */
export function DraftCard({ event, notice }: { event: ProducerEvent; notice?: string }) {
  return (
    <HighlightCard label="Seu rascunho" event={event}>
      {notice === undefined ? null : (
        <p className="px-2 pt-1 type-body-m text-text-secondary">{notice}</p>
      )}
      <div className="mt-auto flex gap-2 pt-4">
        <Button asChild variant="secondary" className="min-w-0 flex-1">
          <Link href={`/producer/events/${event.id}`}>Continuar</Link>
        </Button>
        <Button asChild variant="ghost" className="min-w-0 flex-1">
          <Link href={newEventHref}>
            <Plus aria-hidden />
            Criar outro
          </Link>
        </Button>
      </div>
    </HighlightCard>
  );
}

/** Figma: Enquanto isso (298:3589), for who has no event to go on with. */
export function CreateEventCard({ title, description }: { title: string; description: string }) {
  return (
    <DashboardCard label={title}>
      <span
        aria-hidden
        className="flex size-control-md items-center justify-center rounded-md bg-bg-accent-subtle text-icon-accent [&_svg]:size-icon-md"
      >
        <Calendar />
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="type-heading-h4 text-text-primary">{title}</h2>
        <p className="type-body-m text-text-secondary">{description}</p>
      </div>
      <Button asChild variant="secondary" className="w-full md:w-fit">
        <Link href={newEventHref}>
          <Plus aria-hidden />
          Criar evento
        </Link>
      </Button>
    </DashboardCard>
  );
}
