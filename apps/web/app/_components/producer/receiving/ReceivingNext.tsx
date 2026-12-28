import { Button } from "@access/ui/components/button";
import { EventArt } from "@access/ui/components/event-preview";
import { Plus } from "lucide-react";
import Link from "next/link";

import { categoryIcons } from "../../../_lib/event-categories";
import { eventHref, newEventHref } from "../../../_lib/producer/event-flow";
import { groupEvents } from "../../../_lib/producer/events";
import { useProducer } from "../ProducerContext";

const cardClassName = "hero rounded-xl border border-border-subtle bg-bg-surface";

/**
 * Figma: Enquanto isso, under a verification that BlindPay is reading (SPEC-015 F3): the producer's
 * nearest draft to go on with, or the way to start one.
 */
export function Meanwhile() {
  const { events } = useProducer();
  const draft = groupEvents(events, new Date()).drafts[0];
  const Icon =
    draft === undefined || draft.category === null ? null : categoryIcons[draft.category];
  return (
    <section aria-label="Enquanto isso" className={cardClassName}>
      <div className="flex flex-col gap-4 p-4 hero-wide:flex-row hero-wide:items-center hero-wide:gap-5 hero-wide:pr-5">
        <div className="flex min-w-0 flex-1 items-center gap-4 hero-wide:gap-5">
          <EventArt
            src={draft?.coverUrl ?? null}
            icon={Icon === null ? null : <Icon />}
            className="w-24 shrink-0 rounded-md hero-wide:w-column-m hero-wide:rounded-lg"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="type-body-s text-text-secondary">Enquanto isso, monte seu evento</p>
            <h2 className="type-heading-h4 wrap-anywhere text-text-primary">
              {draft?.name ?? "Comece pelo rascunho"}
            </h2>
            <p className="type-body-m text-text-secondary">
              Publicar fica liberado com a verificação aprovada.
            </p>
          </div>
        </div>
        <Button asChild variant="secondary" className="shrink-0">
          {draft === undefined ? (
            <Link href={newEventHref}>
              <Plus aria-hidden />
              Criar evento
            </Link>
          ) : (
            <Link href={eventHref(draft.id)}>Abrir rascunho</Link>
          )}
        </Button>
      </div>
    </section>
  );
}
