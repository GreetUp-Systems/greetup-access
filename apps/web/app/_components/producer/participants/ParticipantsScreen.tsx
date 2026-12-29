"use client";

import { Button } from "@access/ui/components/button";
import { ChoiceRow, ChoiceRowItem } from "@access/ui/components/choice-row";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@access/ui/components/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@access/ui/components/input-group";
import { type ParticipantEntry, ParticipantRow } from "@access/ui/components/participant";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  Link as LinkIcon,
  ListFilter,
  Search,
  SearchX,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";

import type { Participant, Participants } from "../../../_lib/api/participants";
import type { ProducerEvent } from "../../../_lib/api/producer";
import { copyLinkLabels, useCopy } from "../../../_lib/copy";
import { formatClock } from "../../../_lib/format";
import { eventHref, eventsHref } from "../../../_lib/producer/event-flow";
import {
  everyone,
  foundParts,
  hasEntries,
  initialOf,
  missingLabels,
  type ParticipantsChoice,
  participantsSummary,
  purchaseMoment,
} from "../../../_lib/producer/participants";
import { formatCount } from "../../../_lib/producer/ticket-types";
import { LoadFailed } from "../../LoadFailed";
import { EmptyState } from "../EmptyState";
import { publicLink } from "../event/Publication";
import { useProducer } from "../ProducerContext";
import { ExportWindow, ParticipantWindow } from "./ParticipantWindows";
import { type ParticipantsReading, useParticipants } from "./useParticipants";

const cardClassName = "rounded-xl border border-border-subtle bg-bg-surface";
/** How long the button says that the file was saved. */
const savedMs = 2_500;

/** `/producer/events/[id]/participants` (SPEC-012 12B): who goes to an event of the producer. */
export function ParticipantsScreen({ eventId }: { eventId: string }) {
  const { events } = useProducer();
  const router = useRouter();
  const event = events.find(({ id }) => id === eventId);
  const missing = event === undefined;

  useEffect(() => {
    if (missing) {
      router.replace(eventsHref);
    }
  }, [missing, router]);

  return event === undefined ? null : <EventParticipants event={event} />;
}

/** Figma: Participantes (747:33516 on the desktop, 747:34489 on the phone). */
function EventParticipants({ event }: { event: ProducerEvent }) {
  const [choice, setChoice] = useState<ParticipantsChoice>(everyone);
  const reading = useParticipants(event.id, choice);
  const { view, failed } = reading;
  const change = (next: Partial<ParticipantsChoice>): void =>
    setChoice((current) => ({ ...current, ...next }));

  const total = view?.total ?? event.soldTickets;
  return (
    <div className="room flex flex-col gap-3 md:gap-5">
      <div className="flex flex-col gap-1">
        <Button variant="ghost" className="-ml-4 w-fit max-w-full" asChild>
          <Link href={eventHref(event.id)}>
            <ArrowLeft aria-hidden />
            <span className="truncate">{event.name}</span>
          </Link>
        </Button>
        <header className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="type-heading-h2 text-text-primary md:type-heading-h1">Participantes</h1>
            <p className="type-body-m text-text-secondary">
              {participantsSummary(total, event.startsAt, new Date())}
            </p>
          </div>
          {view === null || view.total === 0 ? null : (
            <ExportButton event={event} choice={choice} view={view} />
          )}
        </header>
      </div>
      {view === null ? (
        failed ? (
          <LoadFailed onRetry={reading.retry} />
        ) : (
          <ListOnItsWay />
        )
      ) : view.total === 0 ? (
        <NoSales slug={event.slug} published={event.status === "published"} />
      ) : (
        <>
          <Filters choice={choice} view={view} onChange={change} />
          {failed ? (
            <LoadFailed onRetry={reading.retry} />
          ) : (
            <List
              reading={reading}
              view={view}
              choice={choice}
              onClear={() => setChoice(everyone)}
            />
          )}
        </>
      )}
    </div>
  );
}

function ExportButton({
  event,
  choice,
  view,
}: {
  event: ProducerEvent;
  choice: ParticipantsChoice;
  view: Participants;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) {
      return;
    }
    const timer = setTimeout(() => setSaved(false), savedMs);
    return () => clearTimeout(timer);
  }, [saved]);
  const icon = saved ? <Check className="text-icon-success" /> : <Download />;

  return (
    <>
      <Button
        variant="secondary"
        size="icon-m"
        className="shrink-0 md:hidden"
        aria-label="Exportar lista"
        onClick={() => setOpen(true)}
      >
        {icon}
      </Button>
      <Button
        variant="secondary"
        className="hidden shrink-0 md:inline-flex"
        iconLeft={icon}
        onClick={() => setOpen(true)}
      >
        {saved ? "Lista exportada" : "Exportar lista"}
      </Button>
      <span role="status" className="sr-only">
        {saved ? "Lista exportada" : ""}
      </span>
      <ExportWindow
        event={event}
        choice={choice}
        view={view}
        open={open}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          setSaved(true);
        }}
      />
    </>
  );
}

function Filters({
  choice,
  view,
  onChange,
}: {
  choice: ParticipantsChoice;
  view: Participants;
  onChange: (next: Partial<ParticipantsChoice>) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { counts, door, ticketTypes } = view;
  const type = ticketTypes.find(({ id }) => id === choice.ticketTypeId);
  const typeLabel = type?.name ?? "Todos os tipos";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <InputGroup className="w-auto flex-1 rounded-full border-border-subtle pr-1">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={100}
          aria-label="Buscar participante"
          placeholder="Nome, e-mail ou código"
          value={choice.query}
          onChange={(event) => onChange({ query: event.target.value })}
        />
        {choice.query === "" ? null : (
          <Button
            variant="ghost"
            size="icon-s"
            aria-label="Limpar busca"
            onClick={() => {
              onChange({ query: "" });
              inputRef.current?.focus();
            }}
          >
            <X />
          </Button>
        )}
      </InputGroup>
      {hasEntries(door) ? (
        <ChoiceRow
          size="s"
          aria-label="Entrada"
          value={choice.entry}
          onValueChange={(entry) => onChange({ entry: entry as ParticipantsChoice["entry"] })}
          className="order-last w-full beside:order-none beside:w-max"
        >
          {(
            [
              ["all", "Todos", counts.all],
              ["entered", "Entraram", counts.entered],
              ["not_entered", missingLabels(door).many, counts.all - counts.entered],
            ] as const
          ).map(([value, label, count]) => (
            <ChoiceRowItem key={value} value={value} className="flex-auto gap-1-5 px-2 beside:px-4">
              {label}
              <span className="type-body-m tabular-nums opacity-70">{formatCount(count)}</span>
            </ChoiceRowItem>
          ))}
        </ChoiceRow>
      ) : null}
      {ticketTypes.length < 2 ? null : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Tipo de ingresso: ${typeLabel}`}
              className={cn(
                "group flex size-control-md shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border bg-bg-surface type-body-m-strong text-text-primary outline-none beside:w-auto beside:max-w-section-aside beside:px-4",
                "hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
                type === undefined ? "border-border-subtle" : "border-border-accent",
              )}
            >
              <ListFilter aria-hidden className="size-icon-md beside:hidden" />
              <span className="hidden truncate beside:block">{typeLabel}</span>
              <ChevronDown
                aria-hidden
                className="hidden size-icon-sm shrink-0 text-icon-secondary transition-transform duration-(--duration-troca) group-data-[state=open]:rotate-180 motion-reduce:transition-none beside:block"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-sidebar">
            <DropdownMenuRadioGroup
              value={choice.ticketTypeId ?? ""}
              onValueChange={(id) => onChange({ ticketTypeId: id === "" ? null : id })}
            >
              {[{ id: "", name: "Todos os tipos", sold: view.total }, ...ticketTypes].map(
                ({ id, name, sold }) => (
                  <DropdownMenuRadioItem key={id} value={id}>
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    <span className="type-body-s text-text-tertiary tabular-nums">
                      {formatCount(sold)}
                    </span>
                  </DropdownMenuRadioItem>
                ),
              )}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

/** The text with what was searched for marked in it. */
function Found({ text, query }: { text: string; query: string }) {
  return query.trim() === ""
    ? text
    : foundParts(text, query).map((part, index) =>
        part.found ? (
          <mark key={index} className="rounded-xs bg-bg-accent-subtle text-text-accent">
            {part.text}
          </mark>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      );
}

function List({
  reading,
  view,
  choice,
  onClear,
}: {
  reading: ParticipantsReading;
  view: Participants;
  choice: ParticipantsChoice;
  onClear: () => void;
}) {
  const [shown, setShown] = useState<Participant | null>(null);
  const [open, setOpen] = useState(false);
  const { items, door } = view;
  const entries = hasEntries(door);

  if (items.length === 0) {
    return <NoOne choice={choice} view={view} onClear={onClear} />;
  }
  const entryOf = ({ checkedInAt }: Participant): ParticipantEntry =>
    !entries
      ? { state: "hidden" }
      : checkedInAt === null
        ? { state: "missing", label: missingLabels(door).one }
        : { state: "entered", at: formatClock(checkedInAt) };
  // The window follows the person as the list is read again.
  const person = shown && (items.find(({ ticketId }) => ticketId === shown.ticketId) ?? shown);

  return (
    <section
      aria-label="Participantes"
      aria-busy={reading.searching}
      className={cn(
        "transition-opacity duration-(--duration-troca) motion-reduce:transition-none beside:rounded-xl beside:border beside:border-border-subtle beside:bg-bg-surface beside:p-2",
        reading.searching && "opacity-60",
      )}
    >
      <div
        aria-hidden
        data-entry={entries ? "shown" : "hidden"}
        className="participant-columns hidden h-control-md border-b border-border-subtle px-4 type-body-s text-text-tertiary beside:grid"
      >
        <span />
        <span>Titular</span>
        <span>Ingresso</span>
        <span>Compra</span>
        {entries ? <span>Entrada</span> : null}
        <span />
      </div>
      <ul>
        {items.map((item, index) => {
          const initial = initialOf(item);
          const previous = items[index - 1];
          const opens = previous === undefined || initialOf(previous) !== initial;
          return (
            <Fragment key={item.ticketId}>
              {opens ? (
                <li
                  aria-hidden
                  className="sticky top-0 z-10 bg-bg-canvas pt-4 pb-1 type-heading-h4 text-text-accent beside:hidden"
                >
                  {initial}
                </li>
              ) : null}
              <li
                className={cn(
                  index > 0 && "beside:border-t beside:border-border-subtle",
                  !opens && "border-t border-border-subtle",
                )}
              >
                <ParticipantRow
                  initial={opens ? initial : undefined}
                  name={<Found text={item.holderName ?? item.email} query={choice.query} />}
                  email={
                    item.holderName === null ? (
                      "Sem titular"
                    ) : (
                      <Found text={item.email} query={choice.query} />
                    )
                  }
                  ticketType={item.ticketType}
                  code={
                    item.code === null ? (
                      "Sendo emitido"
                    ) : (
                      <Found text={item.code} query={choice.query} />
                    )
                  }
                  purchase={purchaseMoment(item.purchasedAt)}
                  entry={entryOf(item)}
                  arrived={reading.arrived.includes(item.ticketId)}
                  onClick={() => {
                    setShown(item);
                    setOpen(true);
                  }}
                />
              </li>
            </Fragment>
          );
        })}
      </ul>
      {reading.more === null ? null : <More more={reading.more} />}
      {person === null ? null : (
        <ParticipantWindow
          participant={person}
          door={door}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

/** The rest of the list comes as its end gets near; the button is there for who does not scroll. */
function More({ more }: { more: NonNullable<ParticipantsReading["more"]> }) {
  const ref = useRef<HTMLDivElement>(null);
  const { busy, failed, load } = more;
  useEffect(() => {
    const element = ref.current;
    if (element === null || busy || failed) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting === true) {
          load();
        }
      },
      { rootMargin: "0px 0px 50% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [busy, failed, load]);
  return (
    <div ref={ref} className="flex flex-col items-center gap-2 py-4">
      {failed ? (
        <p role="alert" className="type-body-m text-text-danger">
          Não deu para carregar o resto da lista.
        </p>
      ) : null}
      <Button variant="secondary" loading={busy} onClick={load}>
        {failed ? "Tentar de novo" : "Mostrar mais"}
      </Button>
    </div>
  );
}

function NoOne({
  choice,
  view,
  onClear,
}: {
  choice: ParticipantsChoice;
  view: Participants;
  onClear: () => void;
}) {
  const query = choice.query.trim();
  const everyoneIn = choice.entry === "not_entered" && view.counts.all > 0;
  const title =
    query !== "" && view.counts.all === 0
      ? `Ninguém com “${query}”`
      : everyoneIn
        ? "Todos já entraram"
        : view.counts.all === 0
          ? "Ninguém com este tipo de ingresso"
          : "Ninguém entrou ainda";
  return (
    <section aria-label="Participantes" className={cardClassName}>
      <EmptyState
        icon={view.counts.all === 0 ? <SearchX /> : <Users />}
        title={title}
        description={
          query !== "" && view.counts.all === 0
            ? "Confira a grafia ou busque pelo código do ingresso."
            : view.counts.all === 0
              ? "Escolha outro tipo para ver a lista."
              : view.door === "open"
                ? "A lista se atualiza sozinha enquanto a porta está aberta."
                : "Escolha “Todos” para ver a lista inteira."
        }
        action={
          <Button variant="secondary" onClick={onClear}>
            Limpar busca e filtros
          </Button>
        }
      />
    </section>
  );
}

/** Figma: Sem vendas (747:34380, 747:35070). */
function NoSales({ slug, published }: { slug: string; published: boolean }) {
  const { state, copy } = useCopy();
  return (
    <section aria-label="Participantes" className={cardClassName}>
      <EmptyState
        icon={<Users />}
        title="A lista começa na primeira venda"
        // The hyphen that does not break the line.
        description={
          "Cada ingresso pago aparece aqui na hora, com o nome e o e\u2011mail do titular."
        }
        action={
          published ? (
            <Button
              variant="inverse"
              iconLeft={state === "copied" ? <Check /> : <LinkIcon />}
              onClick={() => copy(publicLink(slug).url)}
            >
              {state === "idle" ? "Copiar link do evento" : copyLinkLabels[state]}
            </Button>
          ) : undefined
        }
      />
    </section>
  );
}

function ListOnItsWay() {
  return (
    <>
      <span role="status" className="sr-only">
        Carregando os participantes
      </span>
      <Skeleton className="h-control-md rounded-full" />
      <div
        aria-hidden
        className="flex flex-col beside:rounded-xl beside:border beside:border-border-subtle beside:bg-bg-surface beside:p-6"
      >
        {["w-1/3", "w-1/2", "w-2/5", "w-1/3", "w-1/2", "w-2/5"].map((width, index) => (
          <div key={index} className="flex h-16 flex-col justify-center gap-2">
            <Skeleton className={cn("h-4 rounded-full", width)} />
            <Skeleton className="h-3 w-1/4 rounded-full" />
          </div>
        ))}
      </div>
    </>
  );
}
