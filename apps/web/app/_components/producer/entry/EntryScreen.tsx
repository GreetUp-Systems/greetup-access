"use client";

import type { DoorOrigin } from "@access/ui/components/dialog-door";
import { Button } from "@access/ui/components/button";
import { CoverPoster } from "@access/ui/components/event-cover";
import { OpenArches } from "@access/ui/components/open-arches";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  doorPath,
  entryChoice,
  entryRoot,
  entryRoute,
  eventWhenAndWhere,
  type EventWithDoor,
  hasDoor,
  readerPath,
} from "../../../_lib/producer/entry";
import { useNow } from "../../../_lib/use-now";
import { PageHeader } from "../PageHeader";
import { useProducer } from "../ProducerContext";
import { DoorOpen, EventDoor } from "./EventDoor";

/**
 * Entrada (SPEC-009 §8): the door of the event that is receiving people now. Its three addresses are one
 * page: the reader opens over the door, and the browser's back closes it.
 */
export function EntryScreen() {
  const pathname = usePathname();
  const { events, reloadEvents } = useProducer();
  const now = useNow();
  const route = entryRoute(pathname);
  const choice = entryChoice(events, now);
  // What the reader grows from; also says that it was opened here, and back leads to the door.
  const [openedFrom, setOpenedFrom] = useState<DoorOrigin | null>(null);
  const openedHere = useRef(false);

  // The dates of an event may have changed since the system opened.
  useEffect(() => {
    void reloadEvents();
  }, [reloadEvents]);

  const chosen = events.filter(hasDoor).find((event) => event.id === route.eventId) ?? null;
  const event = chosen ?? (choice.kind === "event" ? choice.event : null);
  const go = (path: string): void => window.history.pushState(null, "", path);

  if (event !== null) {
    return (
      <div className="flex flex-col gap-4 md:gap-6">
        <PageHeader
          title="Entrada"
          {...(choice.kind === "choose"
            ? {
                actions: (
                  <Button variant="ghost" onClick={() => go(entryRoot)}>
                    Trocar evento
                  </Button>
                ),
              }
            : {})}
        />
        <EventDoor
          key={event.id}
          event={event}
          now={now}
          reading={route.reading && chosen !== null}
          openedFrom={openedFrom}
          onRead={(button) => {
            setOpenedFrom(button.getBoundingClientRect());
            openedHere.current = true;
            go(readerPath(event.id));
          }}
          onCloseReader={() => {
            if (openedHere.current) {
              openedHere.current = false;
              window.history.back();
            } else {
              window.history.replaceState(null, "", doorPath(event.id));
            }
          }}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-4 md:gap-6">
      <PageHeader title="Entrada" />
      {choice.kind === "choose" ? (
        <ChooseDoor events={choice.events} now={now} onChoose={(id) => go(doorPath(id))} />
      ) : (
        <NoDoor />
      )}
    </div>
  );
}

/** Figma: Dois eventos (715:29465, 716:29432). */
function ChooseDoor({
  events,
  now,
  onChoose,
}: {
  events: EventWithDoor[];
  now: Date;
  onChoose: (eventId: string) => void;
}) {
  return (
    <>
      <p className="type-body-m text-text-secondary">
        {events.length === 2 ? "Dois" : events.length} eventos estão com a porta aberta. Escolha
        qual você vai receber.
      </p>
      <ul className="grid gap-4 md:grid-cols-2 md:gap-6">
        {events.map((event) => (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => onChoose(event.id)}
              className="flex w-full cursor-pointer flex-col gap-3 rounded-xl border border-border-subtle bg-bg-surface p-3 text-left outline-none hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-accent active:opacity-70"
            >
              <CoverPoster src={event.coverUrl} />
              <span className="flex flex-col gap-1 px-2 pb-2">
                <DoorOpen open />
                <span className="type-heading-h3 text-text-primary">{event.name}</span>
                <span className="type-body-m text-text-secondary">
                  {eventWhenAndWhere(event, now)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Figma: Sem evento (715:29652, 716:29716). */
function NoDoor() {
  return (
    <section className="relative isolate mx-auto my-auto flex min-h-chart w-full max-w-feature-art flex-col justify-end overflow-hidden pb-8 md:aspect-14/9 md:pb-16">
      <OpenArches className="-z-10" />
      <div className="mx-auto flex w-full max-w-search-field flex-col items-center gap-2 text-center md:max-w-section-aside">
        <h2 className="type-heading-h3 text-balance text-text-primary">
          A porta do seu evento fica aqui
        </h2>
        <p className="type-body-m text-balance text-text-secondary">
          Quando você publicar um evento, é por aqui que lê os ingressos de quem chega.
        </p>
        <Button asChild variant="inverse" className="mt-2">
          <Link href="/producer/events/new">
            <Plus aria-hidden />
            Criar evento
          </Link>
        </Button>
      </div>
    </section>
  );
}
