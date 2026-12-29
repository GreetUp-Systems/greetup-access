"use client";

import { Button } from "@access/ui/components/button";
import { EventArt } from "@access/ui/components/event-preview";
import { EventPart } from "@access/ui/components/event-part";
import { Skeleton } from "@access/ui/components/skeleton";
import { Status, type StatusState } from "@access/ui/components/status";
import { ArrowLeft, Calendar, MapPin, Upload, User, Users } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

import type { EventSummary } from "../../../_lib/api/producer";
import type { EventDetail } from "../../../_lib/api/producer-events";
import { categoryIcons } from "../../../_lib/event-categories";
import { editHref, eventHref, eventsHref } from "../../../_lib/producer/event-flow";
import {
  capacityPart,
  type EditableSection,
  holdersPart,
  namePart,
  parseSection,
  type PartTexts,
  placePart,
  sectionTitles,
  whenPart,
} from "../../../_lib/producer/event-sections";
import { eventStatus } from "../../../_lib/producer/events";
import { publishRequirements } from "../../../_lib/producer/publication";
import { LoadFailed } from "../../LoadFailed";
import { useProducer } from "../ProducerContext";
import { ProducerLoading } from "../ProducerStates";
import { EditPart } from "./EditPart";
import { useEvent, useEventFlow } from "./EventFlowProvider";
import { EventLight } from "./EventLight";
import {
  ConfirmPublish,
  PublicationBar,
  PublicationCard,
  PublishedBar,
  SalesCard,
  type Solve,
} from "./Publication";
import { PublishScene } from "./PublishScene";
import { ConnectionNotice } from "./QuestionFrame";
import { TicketTypesField } from "./TicketTypes";

/** The scene of the publication is never a blink. */
const shortestScene = 400;

/**
 * Figma: the event page (SPEC-015 §6, C7) at `/producer/events/[id]`: the event as it is, where each part
 * is edited by touching it, and the publication: beside it on the desktop, in the bar of the phone.
 */
export function EventScreen({ eventId }: { eventId: string }) {
  const entry = useEvent(eventId);
  const { events } = useProducer();
  const flow = useEventFlow();
  const router = useRouter();

  useEffect(() => {
    if (entry.status === "gone") {
      router.replace(eventsHref);
    }
  }, [entry.status, router]);

  if (entry.status === "failed") {
    return <LoadFailed onRetry={() => flow.loadEvent(eventId, true)} />;
  }
  if (entry.status === "ready") {
    return <EventPage event={entry.event} />;
  }
  // The list already knows most of it: the page opens with that while the types come.
  const listed = events.find((event) => event.id === eventId);
  return listed === undefined ? <ProducerLoading /> : <EventOnItsWay event={listed} />;
}

/** The cover with the way back, the Status and the way to change it (683:17623, 683:19071). */
function Hero({
  event,
  status,
  onBack,
  onCover,
}: {
  event: EventSummary;
  status: StatusState;
  onBack: () => void;
  onCover?: () => void;
}) {
  const Icon = event.category === null ? null : categoryIcons[event.category];
  return (
    <div className="relative -order-2 -mx-4 -mt-2 md:mx-0 md:mt-0 beside:order-none">
      <EventArt
        src={event.coverUrl}
        icon={Icon === null ? null : <Icon />}
        data-scene="art"
        className="w-full rounded-b-xl md:rounded-xl"
      />
      <Button
        variant="glass"
        size="icon-glass"
        aria-label="Voltar para Eventos"
        className="absolute top-2 left-4 md:hidden"
        onClick={onBack}
      >
        <ArrowLeft />
      </Button>
      <span className="absolute top-4 right-4 rounded-full border border-border-subtle bg-bg-surface">
        <Status status={status} size="m" className="bg-transparent" />
      </span>
      {onCover === undefined ? null : (
        <Button
          variant="glass"
          size="m"
          className="absolute right-4 bottom-4"
          iconLeft={<Upload />}
          onClick={onCover}
        >
          {event.coverUrl === null ? "Enviar capa" : "Trocar capa"}
        </Button>
      )}
    </div>
  );
}

/** The page's columns: the event, and what is beside it on the desktop. */
function Columns({
  coverUrl,
  onBack,
  aside,
  children,
}: {
  coverUrl: string | null;
  onBack: () => void;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 pb-20 md:pb-0">
      <EventLight coverUrl={coverUrl} />
      <header className="hidden h-control-md items-center gap-4 md:flex">
        <Button variant="glass" size="icon-glass" aria-label="Voltar para Eventos" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <p className="type-heading-h4 text-text-primary">Eventos</p>
      </header>
      <div className="room">
        {/* Without room for two columns, what is beside comes right after the cover. */}
        <div className="flex flex-col gap-3 beside:flex-row beside:items-start beside:gap-8">
          <div className="contents beside:flex beside:min-w-0 beside:flex-1 beside:flex-col beside:gap-3">
            {children}
          </div>
          {aside === undefined ? null : (
            <aside className="-order-1 hidden md:block beside:sticky beside:top-8 beside:order-none beside:w-dashboard-aside beside:shrink-0">
              {aside}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

function EventOnItsWay({ event }: { event: EventSummary }) {
  const router = useRouter();
  const back = (): void => router.push(eventsHref);
  return (
    <Columns coverUrl={event.coverUrl} onBack={back}>
      <Hero event={event} status={eventStatus(event, new Date())} onBack={back} />
      <h1 className="py-3 type-heading-h2 wrap-anywhere text-text-primary md:type-heading-h1">
        {event.name}
      </h1>
      <span role="status" className="sr-only">
        Carregando o evento
      </span>
      {["w-1/2", "w-2/3", "w-1/3"].map((width) => (
        <Skeleton key={width} aria-hidden className={`my-3 h-6 rounded-full ${width}`} />
      ))}
    </Columns>
  );
}

function EventPage({ event }: { event: EventDetail }) {
  const { producer, events, reloadEvents } = useProducer();
  const flow = useEventFlow();
  const params = useSearchParams();
  const readOnly = event.status === "cancelled";
  const editing = readOnly ? null : parseSection(params.get("editar"));
  const [confirming, setConfirming] = useState(false);
  const [scene, setScene] = useState<"publishing" | "live" | null>(null);
  const [failed, setFailed] = useState(false);
  const [changed, setChanged] = useState<EditableSection | null>(null);
  const [newType, setNewType] = useState(0);
  const typesRef = useRef<HTMLElement>(null);
  // The window keeps its part while it leaves the screen.
  const [shown, setShown] = useState<{ section: EditableSection; key: number } | null>(null);
  if (editing !== null && shown?.section !== editing) {
    setShown({ section: editing, key: (shown?.key ?? 0) + 1 });
  }

  // The sales come from the events' list (SPEC-015 §6), read again as the page opens.
  useEffect(() => {
    void reloadEvents();
  }, [reloadEvents]);

  useEffect(() => {
    if (changed === null) {
      return;
    }
    const timer = setTimeout(() => setChanged(null), 1700);
    return () => clearTimeout(timer);
  }, [changed]);

  const now = new Date();
  const draft = event.status === "draft";
  const published = event.status === "published";
  const requirements = publishRequirements(event, producer, now);
  const listed = events.find((item) => item.id === event.id);
  const sales = { soldTickets: listed?.soldTickets ?? 0, salesCents: listed?.salesCents ?? 0 };
  const page = eventHref(event.id);

  const back = (): void => flow.back(page, eventsHref);
  const edit = (section: EditableSection): void => {
    // The same part again starts over.
    setShown((current) => ({ section, key: (current?.key ?? 0) + 1 }));
    flow.open(editHref(event.id, section));
  };
  const closeEdit = (): void => {
    if (editing !== null) {
      flow.close(editHref(event.id, editing), page);
    }
  };

  const solve: Solve = (target) => {
    if (target.kind === "section") {
      edit(target.section);
    } else if (target.kind === "newTicketType") {
      setNewType((times) => times + 1);
    } else {
      typesRef.current?.scrollIntoView({ block: "center" });
      typesRef.current?.querySelector("button")?.focus({ preventScroll: true });
    }
  };

  const publish = async (): Promise<void> => {
    // The window is still leaving: a second touch would publish again, be refused and close the scene.
    if (scene !== null) {
      return;
    }
    setConfirming(false);
    setFailed(false);
    setScene("publishing");
    const [result] = await Promise.all([
      flow.publish(event.id),
      new Promise((resolve) => setTimeout(resolve, shortestScene)),
    ]);
    if (result === "published") {
      setScene("live");
      return;
    }
    setScene(null);
    // Otherwise the event or the producer was read again, and the card says what is missing.
    setFailed(result === "failed");
  };

  const part = (section: EditableSection, texts: PartTexts, icon: ReactNode) => (
    <EventPart
      icon={icon}
      value={texts.value}
      detail={texts.detail}
      missing={texts.missing && !readOnly}
      changed={changed === section}
      readOnly={readOnly}
      aria-label={`Editar ${sectionTitles[section]}: ${texts.value}, ${texts.detail}`}
      onClick={() => edit(section)}
    />
  );
  const name = namePart(event);

  let aside: ReactNode;
  if (draft) {
    aside = (
      <PublicationCard
        requirements={requirements}
        onSolve={solve}
        onPublish={() => setConfirming(true)}
      />
    );
  } else if (published || sales.soldTickets > 0) {
    // A cancelled event keeps who bought: it is when the producer most needs to reach them (SPEC-012 P7).
    aside = <SalesCard event={event} sales={sales} sharing={published} />;
  }

  return (
    <>
      <Columns coverUrl={event.coverUrl} onBack={back} aside={aside}>
        {failed ? (
          <div className="-order-2 beside:order-none">
            <ConnectionNotice onRetry={() => void publish()} />
          </div>
        ) : null}
        <Hero
          event={event}
          status={eventStatus(event, now)}
          onBack={back}
          {...(readOnly ? {} : { onCover: () => edit("capa") })}
        />
        <div className="-mx-4 flex flex-col">
          <EventPart
            value={
              <span role="heading" aria-level={1} className="type-heading-h2 md:type-heading-h1">
                {name.value}
              </span>
            }
            detail={name.detail}
            missing={name.missing && !readOnly}
            changed={changed === "nome"}
            readOnly={readOnly}
            className="items-center"
            aria-label={`Editar ${sectionTitles.nome}: ${name.value}, ${name.detail}`}
            onClick={() => edit("nome")}
          />
          {part("data", whenPart(event, now), <Calendar />)}
          {part("local", placePart(event), <MapPin />)}
          {part("capacidade", capacityPart(event), <Users />)}
          {part("titulares", holdersPart(event), <User />)}
        </div>
        {published || (readOnly && sales.soldTickets > 0) ? (
          <div className="mt-3 md:hidden">
            <SalesCard event={event} sales={sales} sharing={false} />
          </div>
        ) : null}
        <section
          ref={typesRef}
          aria-labelledby="event-types-title"
          className="mt-3 flex flex-col gap-4 border-t border-border-subtle pt-6"
        >
          <h2 id="event-types-title" className="type-heading-h4 text-text-primary">
            Ingressos
          </h2>
          <TicketTypesField event={event} requested={newType} readOnly={readOnly} />
        </section>
        <section
          aria-labelledby="event-about-title"
          className="mt-6 flex flex-col gap-2 border-t border-border-subtle pt-6"
        >
          <h2 id="event-about-title" className="type-heading-h4 text-text-primary">
            Sobre o evento
          </h2>
          <div className="-mx-4 flex flex-col">
            {[
              ["Descrição", event.description ?? "Ainda sem descrição"],
              ["Política de reembolso", event.refundPolicy ?? "Ainda sem política de reembolso"],
            ].map(([title, text]) => (
              <EventPart
                key={title}
                value={title}
                detail={text}
                changed={changed === "descricao"}
                readOnly={readOnly}
                aria-label={`Editar ${title}`}
                onClick={() => edit("descricao")}
              />
            ))}
          </div>
        </section>
      </Columns>
      {draft ? (
        <PublicationBar
          requirements={requirements}
          onSolve={solve}
          onPublish={() => setConfirming(true)}
        />
      ) : null}
      {published ? <PublishedBar slug={event.slug} /> : null}
      {shown === null ? null : (
        <EditPart
          key={shown.key}
          event={event}
          section={shown.section}
          open={editing === shown.section}
          sold={sales.soldTickets > 0}
          onClose={closeEdit}
          onSaved={() => {
            setChanged(shown.section);
            closeEdit();
          }}
        />
      )}
      <ConfirmPublish
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => void publish()}
      />
      <PublishScene event={event} state={scene} onClose={() => setScene(null)} />
    </>
  );
}
