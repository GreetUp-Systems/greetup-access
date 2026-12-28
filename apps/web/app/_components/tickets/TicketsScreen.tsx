"use client";

import { ArchLoader } from "@access/ui/components/arch-loader";
import { Button } from "@access/ui/components/button";
import { CoverPoster } from "@access/ui/components/event-cover";
import { SegmentedControl, SegmentedControlItem } from "@access/ui/components/segmented-control";
import { Tabs, TabsContent } from "@access/ui/components/tabs";
import { TicketPass } from "@access/ui/components/ticket-pass";
import { TicketPile, TicketStrip } from "@access/ui/components/ticket-strip";
import { cn } from "@access/ui/lib/utils";
import Link from "next/link";
import { type ComponentProps, useLayoutEffect, useMemo, useState } from "react";

import { formatShortDateTime } from "../../_lib/format";
import { openTicket, takeReturn } from "../../_lib/site/ticket-scene";
import {
  countdown,
  dateAndCity,
  eventMoment,
  type EventTickets,
  groupByEvent,
  splitByTab,
  ticketCount,
  ticketsHref,
  ticketState,
  type TicketsTab,
  ticketTypes,
  venueAndCity,
} from "../../_lib/site/tickets";
import { useNow } from "../../_lib/use-now";
import { LoadFailed } from "../LoadFailed";
import { ArchedMessage } from "../site/ArchedMessage";
import { useMyTickets } from "./MyTickets";
import { TicketDoor, useTicketDoor } from "./TicketDoor";
import { TicketsLight } from "./TicketsLight";
import { TicketsLoading } from "./TicketsStates";
import { useIssuing } from "./useIssuing";

const isServer = typeof window === "undefined";
const useBrowserLayoutEffect = isServer ? () => undefined : useLayoutEffect;

const ticketHref = (group: EventTickets) => `/me/tickets/${group.tickets[0]?.id ?? ""}`;

/** Opens the event's first ticket (M7), which grows out of what was touched (M21). */
function TicketLink({
  group,
  ...props
}: { group: EventTickets } & Omit<ComponentProps<typeof Link>, "href" | "onNavigate">) {
  const href = ticketHref(group);
  return (
    <Link
      href={href}
      onNavigate={(navigation) => {
        navigation.preventDefault();
        openTicket(href, group.event.id);
      }}
      {...props}
    />
  );
}

/**
 * Meus ingressos (SPEC-014 9F; Figma 150:2853 and 146:2582, on the day 663:6586 and 663:6457,
 * Anteriores 157:2232 and 157:2067): one ticket per event (M1), Próximos and Anteriores in the
 * Controle segmentado, the tab in the URL (M2). Próximos: the next event as a whole ticket, with the
 * page in its light, and the others piled under it (M20). Anteriores: the faded posters (M26).
 */
export function TicketsScreen({ tab }: { tab: TicketsTab }) {
  const { state, retry } = useMyTickets();
  const now = useNow();
  const tabs = useMemo(
    () => (state.status === "ready" ? splitByTab(groupByEvent(state.tickets), now) : null),
    [state, now],
  );
  const [back] = useState(takeReturn);

  // Back from a ticket, the list is where it was, on the ticket it comes from.
  useBrowserLayoutEffect(() => {
    if (back === null) {
      return;
    }
    window.scrollTo(0, back.scroll);
    const piece = document.querySelector<HTMLElement>(
      `[data-ticket-event="${CSS.escape(back.eventId)}"]`,
    );
    const link = piece?.matches("a") === true ? piece : piece?.querySelector<HTMLElement>("a");
    link?.focus({ preventScroll: true });
  }, [back]);

  return (
    <Tabs
      value={tab}
      onValueChange={(value) =>
        window.history.replaceState(null, "", ticketsHref(value === "past" ? "past" : "upcoming"))
      }
      className="gap-4 md:gap-8"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="type-heading-h1 text-text-primary">Meus ingressos</h1>
        <SegmentedControl aria-label="Meus ingressos" className="md:w-segmented-control">
          <SegmentedControlItem value="upcoming">Próximos</SegmentedControlItem>
          <SegmentedControlItem value="past">Anteriores</SegmentedControlItem>
        </SegmentedControl>
      </div>
      <TabsContent value={tab}>
        {state.status === "failed" ? (
          <LoadFailed onRetry={retry} />
        ) : tabs === null ? (
          <TicketsLoading />
        ) : tab === "upcoming" ? (
          <Upcoming
            groups={tabs.upcoming}
            hasPast={tabs.past.length > 0}
            now={now}
            still={back !== null}
          />
        ) : (
          <Past groups={tabs.past} still={back !== null} />
        )}
      </TabsContent>
    </Tabs>
  );
}

function Upcoming({
  groups,
  hasPast,
  now,
  still,
}: {
  groups: EventTickets[];
  hasPast: boolean;
  now: Date;
  /** The list comes back from a ticket: it is there, and only the ticket moves. */
  still: boolean;
}) {
  const [next, ...others] = groups;
  if (next === undefined) {
    // With nothing at all, the empty state; with only past events, where they are (M13).
    return hasPast ? (
      <ArchedMessage
        title="Nenhum evento pela frente"
        description="Os ingressos de eventos que já passaram estão em Anteriores."
        explore
      />
    ) : (
      <ArchedMessage
        title="Nenhum ingresso por aqui"
        description="Quando você comprar um ingresso, ele aparece aqui com o QR Code para a entrada."
        explore
      />
    );
  }

  return (
    <>
      <TicketsLight coverUrl={next.event.coverUrl} />
      <div className={cn(!still && "rise")}>
        <NextEvent key={next.event.id} group={next} now={now} />
      </div>
      {others.length === 0 ? null : (
        <section
          aria-labelledby="mais-proximos"
          className={cn("mt-8 md:mt-10", !still && "rise delay-(--duration-toque)")}
        >
          <h2 id="mais-proximos" className="type-heading-h4 text-text-primary md:type-heading-h3">
            Mais próximos
          </h2>
          <TicketPile className="mt-3 md:mt-5">
            {others.map((group) => (
              <li key={group.event.id}>
                <TicketStrip
                  asChild
                  coverUrl={group.event.coverUrl}
                  title={group.event.name}
                  detail={dateAndCity(group.event)}
                  count={ticketCount(group.tickets.length)}
                  when={countdown(group.event, now)}
                  data-ticket-event={group.event.id}
                  data-ticket-piece="card"
                >
                  <TicketLink group={group} />
                </TicketStrip>
              </li>
            ))}
          </TicketPile>
        </section>
      )}
    </>
  );
}

/**
 * The next event, as a whole ticket. The stub says how many there are and opens them; on the day it
 * goes straight to the QR code at the door (M24), and while they are being issued it waits with the
 * Arco (M25).
 */
function NextEvent({ group, now }: { group: EventTickets; now: Date }) {
  const { event, tickets } = group;
  const { moment, when } = eventMoment(event, now);
  const door = useTicketDoor();
  useIssuing(tickets);
  const issuing = tickets.every((ticket) => ticketState(ticket) === "issuing");
  const count = ticketCount(tickets.length);
  // The first one still to enter is what the door opens on.
  const entering = tickets.findIndex((ticket) => ticketState(ticket) === "valid");
  const atDoor = moment === "live" && entering >= 0;

  const stub = (
    <div className="ticket-stub-row">
      {issuing ? <ArchLoader size="m" className="md:mx-auto" /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0-5 md:flex-none md:gap-2-5">
        {issuing ? (
          <>
            <span className="type-body-l-strong">Emitindo</span>
            <span className="type-body-s text-text-secondary">Leva só alguns segundos.</span>
          </>
        ) : (
          <>
            <span className="type-body-l-strong md:type-numeric-display">
              {tickets.length}
              <span className="md:sr-only"> {tickets.length === 1 ? "ingresso" : "ingressos"}</span>
            </span>
            <span className="truncate type-body-s text-text-secondary md:type-body-l">
              <span aria-hidden className="hidden md:inline">
                {tickets.length === 1 ? "ingresso" : "ingressos"} ·{" "}
              </span>
              {ticketTypes(tickets)}
            </span>
          </>
        )}
      </div>
      <div className="relative z-2 flex flex-col gap-2-5">
        {atDoor ? (
          <Button
            variant="inverse"
            onClick={(click) => door.show(click.currentTarget, entering)}
            aria-haspopup="dialog"
          >
            Mostrar na entrada
          </Button>
        ) : issuing ? null : (
          <Button asChild variant="inverse">
            <TicketLink group={group}>Mostrar ingresso</TicketLink>
          </Button>
        )}
        <Button asChild variant="ghost" className="hidden md:inline-flex">
          <Link href={`/e/${event.slug}`}>Ver evento</Link>
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <TicketPass
        layout="card"
        moment={moment}
        when={when}
        coverUrl={event.coverUrl}
        title={
          <h2 className="type-heading-h2 text-balance wrap-anywhere md:type-heading-h1">
            {event.name}
          </h2>
        }
        date={formatShortDateTime(event.startsAt)}
        place={venueAndCity(event)}
        stub={stub}
        aria-label={event.name}
        data-ticket-event={event.id}
        data-ticket-piece="card"
      >
        {/* The whole ticket opens it. "Mostrar ingresso" already says so to the keyboard. */}
        <TicketLink
          group={group}
          aria-label={`Abrir ${count} de ${event.name}`}
          {...(atDoor || issuing ? {} : { "aria-hidden": true, tabIndex: -1 })}
          className="ticket-open outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
        />
      </TicketPass>
      <TicketDoor door={door} group={group} />
    </>
  );
}

function Past({ groups, still }: { groups: EventTickets[]; still: boolean }) {
  if (groups.length === 0) {
    return (
      <ArchedMessage
        title="Nenhum evento anterior"
        description="Os eventos que já passaram aparecem aqui."
      />
    );
  }
  return (
    <ul
      className={cn("grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-5", !still && "rise")}
    >
      {groups.map((group) => {
        const cancelled = group.event.status === "cancelled";
        return (
          <li key={group.event.id} className="min-w-0">
            <TicketLink
              group={group}
              data-ticket-event={group.event.id}
              className="group flex flex-col gap-0-5 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-border-accent"
            >
              <CoverPoster src={group.event.coverUrl} className="cover-past" />
              <h2 className="mt-2-5 truncate type-body-m-strong text-text-primary">
                {group.event.name}
              </h2>
              <p
                className={cn(
                  "truncate type-body-s",
                  cancelled ? "text-text-danger" : "text-text-secondary",
                )}
              >
                {cancelled ? "Cancelado" : dateAndCity(group.event)}
              </p>
            </TicketLink>
          </li>
        );
      })}
    </ul>
  );
}
