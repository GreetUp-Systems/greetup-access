"use client";

import { Button } from "@access/ui/components/button";
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@access/ui/components/carousel";
import { PageDots } from "@access/ui/components/page-dots";
import { TicketPass } from "@access/ui/components/ticket-pass";
import { TopBar } from "@access/ui/components/top-bar";
import { motionAllowed } from "@access/ui/lib/motion";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { TicketView } from "../../_lib/api/tickets";
import { formatShortDateTime } from "../../_lib/format";
import { closeTicket, openedFromList } from "../../_lib/site/ticket-scene";
import {
  backHref,
  eventDetail,
  eventMoment,
  type EventTickets,
  groupByEvent,
  ticketCode,
  ticketPosition,
  ticketsHeading,
  ticketState,
  venueAndCity,
} from "../../_lib/site/tickets";
import { useNow } from "../../_lib/use-now";
import { LoadFailed } from "../LoadFailed";
import { useMyTickets } from "./MyTickets";
import { TicketDoor, useTicketDoor } from "./TicketDoor";
import { TicketsLight } from "./TicketsLight";
import { TicketLoading } from "./TicketStates";
import { TicketStub } from "./TicketStub";
import { useIssuing } from "./useIssuing";

const isServer = typeof window === "undefined";
const useBrowserLayoutEffect = isServer ? () => undefined : useLayoutEffect;

const ticketPath = (id: string) => `/me/tickets/${id}`;

/**
 * The opened ticket (SPEC-014 M4, 9F; Figma 156:2434 and 154:3551, with the states of 465:7844 to
 * 465:7950). The address names one ticket; the screen shows the tickets of its event with that one
 * selected: the poster and the event stay, and only the stub slides from one ticket to the next
 * (M22), which changes the address without leaving the screen (M11). On the desktop, the event and
 * the list of its tickets are beside it.
 */
export function TicketScreen({ ticketId }: { ticketId: string }) {
  const { state: list, retry, details, readTickets } = useMyTickets();
  const now = useNow();
  const door = useTicketDoor();
  const screenRef = useRef<HTMLDivElement>(null);

  const detail = details[ticketId];
  const group = useMemo<EventTickets | null>(() => {
    if (list.status !== "ready") {
      return null;
    }
    const listed = list.tickets.find((ticket) => ticket.id === ticketId);
    if (listed !== undefined) {
      return groupByEvent(list.tickets).find((each) => each.event.id === listed.event.id) ?? null;
    }
    // Past the list's 200 (M12): the ticket alone, once read.
    return detail?.status === "ready"
      ? { event: detail.ticket.event, tickets: [detail.ticket] }
      : null;
  }, [list, ticketId, detail]);

  // The ticket of the address at once; the others of its event as soon as the list names them.
  const groupIds = group?.tickets.map((ticket) => ticket.id).join(",") ?? "";
  useEffect(() => {
    readTickets([ticketId, ...(groupIds === "" ? [] : groupIds.split(","))]);
  }, [readTickets, ticketId, groupIds]);

  // The latest of each ticket: read on its own when it was, from the list otherwise.
  const tickets = useMemo<TicketView[]>(
    () =>
      group?.tickets.map((ticket) => {
        const read = details[ticket.id];
        return read?.status === "ready" ? read.ticket : ticket;
      }) ?? [],
    [group, details],
  );
  useIssuing(tickets);

  // Opened from the list, it starts at the top, and the keyboard is in it.
  useBrowserLayoutEffect(() => {
    if (openedFromList()) {
      window.scrollTo(0, 0);
      screenRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const select = useCallback(
    (index: number) => {
      const id = groupIds.split(",")[index];
      if (id !== undefined && id !== "") {
        window.history.replaceState(null, "", ticketPath(id));
      }
    },
    [groupIds],
  );

  if (detail?.status === "not_found") {
    notFound();
  }
  if (group === null) {
    const failed =
      list.status === "failed" || (list.status === "ready" && detail?.status === "failed");
    return failed ? (
      <LoadFailed
        onRetry={() => {
          retry();
          readTickets([ticketId]);
        }}
      />
    ) : (
      <TicketLoading />
    );
  }

  const { event } = group;
  const { moment, when } = eventMoment(event, now);
  const selectedIndex = Math.max(
    0,
    tickets.findIndex((ticket) => ticket.id === ticketId),
  );
  const back = backHref(event, now);

  return (
    <div ref={screenRef} tabIndex={-1} className="outline-none">
      <TicketsLight coverUrl={event.coverUrl} />
      {/* Phone: the Barra superior, over the frame's margin, with the back (M8) and where one is. */}
      <TopBar
        type="navigation"
        title={ticketPosition(selectedIndex, tickets.length)}
        onBack={() => closeTicket(back, event.id)}
        end={<PageDots count={tickets.length} current={selectedIndex} />}
        className="-mx-4 -mt-2 md:hidden"
      />
      <Button asChild variant="secondary" size="icon-m" className="hidden md:inline-flex">
        <Link
          href={back}
          aria-label="Voltar"
          onNavigate={(navigation) => {
            navigation.preventDefault();
            closeTicket(back, event.id);
          }}
        >
          <ArrowLeft aria-hidden />
        </Link>
      </Button>

      <div className="mt-2 flex flex-col md:mt-4 md:flex-row md:items-start md:gap-16">
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="sr-only md:not-sr-only md:type-heading-h1 md:text-text-primary">
            {event.name}
          </h1>
          <div className="hidden md:contents">
            <p className="mt-2 type-body-l text-text-secondary">{eventDetail(event)}</p>
            <h2 className="mt-8 type-heading-h4 text-text-primary">
              {ticketsHeading(tickets.length)}
            </h2>
            <ul className="mt-3 flex flex-col gap-2-5">
              {tickets.map((ticket, index) => (
                <li key={ticket.id}>
                  <TicketChoice
                    ticket={ticket}
                    position={index + 1}
                    selected={index === selectedIndex}
                    onSelect={() => select(index)}
                  />
                </li>
              ))}
            </ul>
            <p className="mt-3 type-body-m text-text-secondary">
              {event.status === "cancelled"
                ? "Este evento foi cancelado. Fale com quem organiza sobre o reembolso."
                : "Mostre o QR Code na entrada. Cada ingresso vale uma entrada e só pode ser lido uma vez."}
            </p>
          </div>
        </div>

        <div className="md:w-1/3 md:shrink-0">
          <TicketPass
            layout="open"
            moment={moment}
            when={when}
            coverUrl={event.coverUrl}
            title={<p className="type-heading-h3 text-balance wrap-anywhere">{event.name}</p>}
            date={formatShortDateTime(event.startsAt)}
            place={venueAndCity(event)}
            aria-label={`Ingresso de ${event.name}`}
            data-ticket-event={event.id}
            data-ticket-piece="card"
            stub={
              <Stubs
                key={groupIds}
                label={ticketsHeading(tickets.length)}
                selectedIndex={selectedIndex}
                onSelect={select}
                stubs={tickets.map((ticket, index) => ({
                  id: ticket.id,
                  label: ticketPosition(index, tickets.length),
                  content: (
                    <TicketStub
                      ticket={ticket}
                      detail={details[ticket.id]}
                      position={index + 1}
                      onShow={(plate) => door.show(plate, index)}
                      onRetry={() => readTickets([ticket.id])}
                    />
                  ),
                }))}
              />
            }
          />
          <PageDots
            count={tickets.length}
            current={selectedIndex}
            className="mt-4 hidden md:flex"
          />
        </div>
      </div>
      <TicketDoor door={door} group={group} onSelect={select} />
    </div>
  );
}

/** Figma: Ingresso 1, in the opened ticket's column (465:7867): one of the tickets of the event. */
function TicketChoice({
  ticket,
  position,
  selected,
  onSelect,
}: {
  ticket: TicketView;
  position: number;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Link
      href={ticketPath(ticket.id)}
      replace
      scroll={false}
      onNavigate={(navigation) => {
        navigation.preventDefault();
        onSelect();
      }}
      aria-current={selected ? "page" : undefined}
      data-selected={selected || undefined}
      className="flex items-center gap-3 rounded-lg border border-border-subtle bg-bg-subtle px-5 py-3 text-text-primary transition-colors outline-none hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent data-selected:border-border-accent data-selected:bg-glass-tint-accent data-selected:inset-ring-1 data-selected:inset-ring-border-accent"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0-5">
        <span className="type-body-l-strong">Ingresso {position}</span>
        <span className="truncate type-body-s text-text-secondary">{ticket.ticketType.name}</span>
      </span>
      <span className="type-mono-m text-text-secondary">
        {ticketState(ticket) === "issuing" ? "Emitindo" : ticketCode(ticket)}
      </span>
    </Link>
  );
}

/**
 * The stubs of the event's tickets. They open on the selected one and then move by themselves; a
 * selection that does not come from a swipe (the list, the door, the history) slides to it. The
 * options never change after it opens, so a swipe is never cut by embla starting over.
 */
function Stubs({
  label,
  stubs,
  selectedIndex,
  onSelect,
}: {
  label: string;
  stubs: ReadonlyArray<{ id: string; label: string; content: ReactNode }>;
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  const [api, setApi] = useState<CarouselApi>();
  const [opts] = useState(() => ({ startIndex: selectedIndex }));
  useEffect(() => {
    if (api !== undefined && api.selectedScrollSnap() !== selectedIndex) {
      api.scrollTo(selectedIndex, !motionAllowed());
    }
  }, [api, selectedIndex]);

  return (
    <Carousel
      opts={opts}
      setApi={setApi}
      onSelectedIndexChange={onSelect}
      aria-label={label}
      className="h-full rounded-xl focus-visible:-outline-offset-2"
    >
      <CarouselContent>
        {stubs.map((stub, index) => (
          <CarouselItem
            key={stub.id}
            aria-label={stub.label}
            // Only the ticket in view answers to the keyboard and to a screen reader.
            inert={index !== selectedIndex}
          >
            {stub.content}
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
