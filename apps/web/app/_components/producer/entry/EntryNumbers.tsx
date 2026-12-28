"use client";

import { EntryItem, TicketTypeCount } from "@access/ui/components/entry";

import type { EventEntry } from "../../../_lib/api/entry";
import { formatClock } from "../../../_lib/format";
import { enteredPercent } from "../../../_lib/producer/entry";

/** "38 de 120 entraram". */
export function EnteredCount({
  entry,
  className,
}: {
  entry: EventEntry | null;
  className?: string;
}) {
  return (
    <p className={className}>
      <span className="tabular-nums">
        {entry === null ? " " : `${entry.entered} de ${entry.sold} entraram`}
      </span>
    </p>
  );
}

/** Figma: Por tipo. Before the door opens, only how many are coming. */
export function CountByType({ entry, opened }: { entry: EventEntry; opened: boolean }) {
  return (
    <ul className="flex flex-col gap-4">
      {entry.ticketTypes.map((type) => (
        <TicketTypeCount
          key={type.id}
          name={type.name}
          count={
            opened
              ? `${type.entered} de ${type.sold}`
              : `${type.sold} ${type.sold === 1 ? "ingresso" : "ingressos"}`
          }
          {...(opened ? { percent: enteredPercent(type) } : {})}
        />
      ))}
    </ul>
  );
}

/** Figma: Últimas entradas. The phone shows the first four under the door. */
export function LastEntries({
  entry,
  arrived,
  limit,
  phoneLimit = limit,
}: {
  entry: EventEntry;
  arrived: readonly string[];
  limit: number;
  phoneLimit?: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="type-body-l-strong text-text-primary">Últimas entradas</h2>
      {entry.recent.length === 0 ? (
        <p className="type-body-m text-text-secondary">
          Ninguém ainda. Cada entrada aparece aqui na hora.
        </p>
      ) : (
        <ul>
          {entry.recent.slice(0, limit).map((row, index) => (
            <EntryItem
              key={row.code}
              name={row.holderName}
              code={row.code}
              ticketType={row.ticketType}
              time={formatClock(row.checkedInAt)}
              isNew={arrived.includes(row.code)}
              className={index >= phoneLimit ? "hidden md:flex" : undefined}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
