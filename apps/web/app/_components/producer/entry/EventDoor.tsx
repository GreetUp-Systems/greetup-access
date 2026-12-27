"use client";

import { ArchLoader } from "@access/ui/components/arch-loader";
import { ArchProgress } from "@access/ui/components/arch-progress";
import { Button } from "@access/ui/components/button";
import type { DoorOrigin } from "@access/ui/components/dialog-door";
import { CoverLight, CoverPoster } from "@access/ui/components/event-cover";
import { cn } from "@access/ui/lib/utils";
import { Keyboard, QrCode } from "lucide-react";
import { useState } from "react";

import type { EventEntry } from "../../../_lib/api/entry";
import { formatClock } from "../../../_lib/format";
import {
  doorMoment,
  doorOpening,
  enteredPercent,
  eventWhenAndWhere,
  type EventWithDoor,
} from "../../../_lib/producer/entry";
import { useCountUp } from "../../../_lib/use-count-up";
import { LoadFailed } from "../../LoadFailed";
import { DashboardCard } from "../DashboardCard";
import { CodeWindow } from "./CodeWindow";
import { CountByType, LastEntries } from "./EntryNumbers";
import { Reader } from "./Reader";
import { useEntry } from "./useEntry";
import { useReadingFeedback } from "./useReadingFeedback";

interface EventDoorProps {
  event: EventWithDoor;
  now: Date;
  /** The reader is open: its address is the one in the bar. */
  reading: boolean;
  openedFrom: DoorOrigin | null;
  onRead: (button: HTMLElement) => void;
  onCloseReader: () => void;
}

/**
 * Figma: Porta aberta, Antes de abrir and Depois do evento (715:29255, 715:29387, 715:29564; desktop
 * 716:29152, 716:29295, 716:29583): the brand's arch is the door, and it fills with who went in.
 */
export function EventDoor({
  event,
  now,
  reading,
  openedFrom,
  onRead,
  onCloseReader,
}: EventDoorProps) {
  const moment = doorMoment(event, now);
  const door = useEntry(event.id, moment === "open");
  const feedback = useReadingFeedback();
  const [typing, setTyping] = useState(false);
  const [said, setSaid] = useState("");
  const { entry } = door;
  const opening = doorOpening(event, now);

  if (door.failed) {
    return <LoadFailed onRetry={door.retry} />;
  }
  return (
    <>
      <div className="dashboard-row items-start">
        <section
          aria-label={event.name}
          className="door-card relative isolate flex flex-col gap-5 overflow-hidden rounded-xl border border-border-subtle bg-bg-surface p-4 md:gap-6 md:p-8"
        >
          <CoverLight src={event.coverUrl} />
          <div className="flex items-center gap-3">
            <CoverPoster src={event.coverUrl} className="w-20 rounded-sm" />
            <div className="flex min-w-0 flex-col gap-0-5">
              <h2 className="truncate type-body-l-strong text-text-primary md:type-heading-h4">
                {event.name}
              </h2>
              <p className="truncate type-body-s text-text-secondary">
                {eventWhenAndWhere(event, now)}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-12">
            <div className="relative isolate mx-auto shrink-0 md:mx-0">
              {door.arrived.length === 0 ? null : (
                <span
                  key={door.arrived[0]}
                  aria-hidden
                  className="door-light absolute inset-0 -z-10"
                />
              )}
              {entry === null ? (
                <WaitingDoor />
              ) : moment === "not_open" ? (
                <ArchProgress
                  value={0}
                  size="xl"
                  reading={opening.reading}
                  caption={opening.caption}
                  aria-label="A porta ainda não abriu"
                />
              ) : (
                <EnteredArch entry={entry} />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col-reverse gap-5 md:flex-col md:gap-6">
              {moment === "not_open" ? (
                <p className="text-center type-body-m text-text-secondary md:text-left">
                  {opening.sentence}
                </p>
              ) : (
                <div className="flex flex-col gap-6">
                  <span className="hidden md:block">
                    <DoorOpen open={moment === "open"} />
                  </span>
                  {entry === null ? null : <CountByType entry={entry} opened />}
                </div>
              )}
              {moment === "open" ? (
                <div className="flex flex-col gap-2">
                  <Button
                    variant="inverse"
                    size="l"
                    className="w-full"
                    iconLeft={<QrCode aria-hidden />}
                    onClick={(click) => {
                      feedback.prepare();
                      onRead(click.currentTarget);
                    }}
                  >
                    Ler ingressos
                  </Button>
                  <Button
                    variant="secondary"
                    size="l"
                    className="w-full"
                    iconLeft={<Keyboard aria-hidden />}
                    onClick={() => {
                      feedback.prepare();
                      setTyping(true);
                    }}
                  >
                    Digitar código
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </section>
        {entry === null ? null : <Beside entry={entry} moment={moment} arrived={door.arrived} />}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
      <CodeWindow
        eventId={event.id}
        open={typing && moment === "open"}
        onClose={() => setTyping(false)}
        onAdmitted={(admitted) => {
          feedback.play("good");
          door.admit(admitted);
          setSaid(`Entrada liberada. ${admitted.ticket.code}`);
        }}
        onRefused={() => feedback.play("bad")}
      />
      <Reader
        open={reading && moment === "open"}
        event={event}
        door={door}
        feedback={feedback}
        from={openedFrom}
        onClose={onCloseReader}
      />
    </>
  );
}

function EnteredArch({ entry }: { entry: EventEntry }) {
  return (
    <ArchProgress
      value={enteredPercent(entry)}
      size="xl"
      reading={useCountUp(entry.entered)}
      caption={`de ${entry.sold} entraram`}
      aria-label="Entraram"
    />
  );
}

/** The arch's place while the numbers load. */
function WaitingDoor() {
  return (
    <div className="flex aspect-square w-arch-l items-center justify-center md:w-arch-2xl">
      <ArchLoader size="m" />
      <span role="status" className="sr-only">
        Carregando
      </span>
    </div>
  );
}

/** "Porta aberta", with the light on, or "Porta fechada". */
export function DoorOpen({ open }: { open: boolean }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 type-body-m-strong",
        open ? "text-text-primary" : "text-text-secondary",
      )}
    >
      <span
        aria-hidden
        className={cn("size-2 rounded-full", open ? "bg-bg-success" : "bg-text-tertiary")}
      />
      {open ? "Porta aberta" : "Porta fechada"}
    </span>
  );
}

/** Beside the door: who is coming, who has just gone in, or how it was. */
function Beside({
  entry,
  moment,
  arrived,
}: {
  entry: EventEntry;
  moment: ReturnType<typeof doorMoment>;
  arrived: readonly string[];
}) {
  if (moment === "open") {
    return (
      <DashboardCard label="Últimas entradas" className="p-4">
        <LastEntries entry={entry} arrived={arrived} limit={6} phoneLimit={4} />
      </DashboardCard>
    );
  }
  if (moment === "not_open") {
    return (
      <DashboardCard label="Quem vem" className="p-4">
        <h2 className="type-body-l-strong text-text-primary">Quem vem</h2>
        <CountByType entry={entry} opened={false} />
      </DashboardCard>
    );
  }
  const facts = [
    ["Primeira entrada", entry.firstEntryAt === null ? null : formatClock(entry.firstEntryAt)],
    ["Última entrada", entry.lastEntryAt === null ? null : formatClock(entry.lastEntryAt)],
    ["Não vieram", String(Math.max(0, entry.sold - entry.entered))],
  ].filter((fact): fact is [string, string] => fact[1] !== null);
  return (
    <DashboardCard label="Como foi" className="p-4">
      <h2 className="type-body-l-strong text-text-primary">Como foi</h2>
      <dl className="flex flex-col gap-3">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="type-body-m text-text-secondary">{label}</dt>
            <dd className="type-body-m-strong text-text-primary tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </DashboardCard>
  );
}
