"use client";

import { Button } from "@access/ui/components/button";
import { CoverPoster, EventThumbnail } from "@access/ui/components/event-cover";
import { Progress } from "@access/ui/components/progress";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import type { ProducerEvent, RecentSale } from "../../_lib/api/producer";
import { formatShortDateTime, formatShortPrice, formatTimeAgo } from "../../_lib/format";
import { saleKeys } from "../../_lib/producer/dashboard";
import { soldPercent } from "../../_lib/producer/events";
import { DashboardCard } from "./DashboardCard";

/** "62 de 150" with its bar, or that nothing was sold; a draft has neither. */
function Sold({ event }: { event: ProducerEvent }) {
  return (
    <>
      <span className="shrink-0 type-body-s text-text-secondary">
        {event.soldTickets === 0
          ? "Nenhuma venda ainda"
          : `${event.soldTickets} de ${event.capacity}`}
      </span>
      <Progress value={soldPercent(event)} aria-label="Vendidos" />
    </>
  );
}

/**
 * Figma: Outros eventos (284:1571, 291:2431): up to three, on sale and then the drafts, each opening
 * its event; the whole list is in Eventos (SPEC-015 L6).
 */
export function OtherEventsCard({
  title,
  events,
}: {
  title: string;
  events: readonly ProducerEvent[];
}) {
  return (
    <DashboardCard label={title} className="md:gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="type-heading-h4 text-text-primary">{title}</h2>
        <Button asChild variant="ghost" size="s">
          <Link href="/producer/events">
            Ver todos
            <ChevronRight aria-hidden />
          </Link>
        </Button>
      </div>
      <ul className="flex flex-col gap-4 md:gap-0">
        {events.map((event) => {
          const draft = event.status === "draft";
          return (
            <li
              key={event.id}
              className="group/row relative flex items-start gap-3 md:items-center md:gap-4 md:py-1-5"
            >
              <CoverPoster src={event.coverUrl} className="w-20 rounded-sm" />
              <div className="flex min-w-0 flex-1 flex-col gap-0-5">
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    href={`/producer/events/${event.id}`}
                    className="truncate type-body-m-strong text-text-primary outline-none group-hover/row:underline after:absolute after:-inset-1 after:rounded-md focus-visible:after:inset-ring-2 focus-visible:after:inset-ring-border-accent"
                  >
                    {event.name}
                  </Link>
                  <span className="shrink-0 md:hidden">
                    <Revenue event={event} />
                  </span>
                </div>
                <span className="truncate type-body-s text-text-tertiary">
                  {[formatShortDateTime(event.startsAt), event.venueName]
                    .filter((part) => part !== null && part !== "")
                    .join(" · ")}
                </span>
                {draft ? null : (
                  <div className="flex items-center gap-2-5 md:hidden">
                    <Sold event={event} />
                  </div>
                )}
              </div>
              <div className="hidden w-column-m shrink-0 flex-col gap-1-5 md:flex">
                {draft ? null : <Sold event={event} />}
              </div>
              <span className="hidden w-column-s shrink-0 text-right md:block">
                <Revenue event={event} />
              </span>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}

function Revenue({ event }: { event: ProducerEvent }) {
  if (event.status === "draft") {
    return <span className="type-body-s text-text-secondary md:type-body-m">Rascunho</span>;
  }
  return event.salesCents === 0 ? null : (
    <span className="type-body-m-strong text-text-primary tabular-nums">
      {formatShortPrice(event.salesCents)}
    </span>
  );
}

/**
 * Figma: Últimas vendas (284:1571): the last confirmed sales, with the cover of their event, the
 * subtotal and how long ago, without anything about who bought (RN-010, N6). A line that has just
 * arrived is lit for a moment (L4).
 */
export function RecentSalesCard({
  sales,
  events,
  arrived,
  now,
}: {
  /** Null while they load. */
  sales: readonly RecentSale[] | null;
  events: readonly ProducerEvent[];
  /** The lines that the last reading brought, by `saleKeys`. */
  arrived: ReadonlySet<string> | null;
  now: Date;
}) {
  const covers = new Map(events.map((event) => [event.name, event.coverUrl]));
  const keys = sales === null ? [] : saleKeys(sales);
  return (
    <DashboardCard label="Últimas vendas">
      <h2 className="flex min-h-control-sm items-center type-heading-h4 text-text-primary">
        Últimas vendas
      </h2>
      {sales === null ? (
        <div className="flex flex-col gap-4">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-control-md w-full rounded-md" />
          ))}
        </div>
      ) : sales.length === 0 ? (
        <p className="type-body-m text-text-secondary">
          Nenhuma ainda. Cada venda entra aqui na hora.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {sales.map((sale, index) => (
            <li
              key={keys[index]}
              data-arrived={arrived?.has(keys[index]!) || undefined}
              className={cn(
                "flex items-center gap-3 rounded-md",
                arrived?.has(keys[index]!) && "sale-row",
              )}
            >
              <EventThumbnail
                src={covers.get(sale.eventName) ?? null}
                className="size-control-md md:size-control-md"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0-5">
                <span className="truncate type-body-m-strong text-text-primary">
                  {sale.quantity} × {sale.ticketTypeName}
                </span>
                <span className="truncate type-body-s text-text-tertiary">{sale.eventName}</span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0-5">
                <span className="type-body-m-strong text-text-primary tabular-nums">
                  {formatShortPrice(sale.subtotalCents)}
                </span>
                <span className="type-body-s text-text-tertiary">
                  {formatTimeAgo(sale.confirmedAt, now)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
