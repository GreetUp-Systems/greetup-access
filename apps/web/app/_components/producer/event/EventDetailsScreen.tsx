"use client";

import { CoverPlaces } from "@access/ui/components/cover-places";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import type { EventDetail } from "../../../_lib/api/producer-events";
import {
  DETAILS_PASSOS,
  detailsHref,
  DRAFT_PASSOS,
  eventHref,
  eventsHref,
  newEventStepHref,
  questionAction,
  questionHref,
  resolvePasso,
} from "../../../_lib/producer/event-flow";
import { draftFromEvent, textsChanges, textsFromEvent } from "../../../_lib/producer/event-form";
import { previewTexts } from "../../../_lib/producer/event-preview";
import { parsePasso } from "../../../_lib/producer/receiving-flow";
import { LoadFailed } from "../../LoadFailed";
import { ProducerLoading } from "../ProducerStates";
import { CoverUpload } from "./CoverUpload";
import { TextsFields } from "./EventFields";
import { useEvent, useEventFlow } from "./EventFlowProvider";
import { ConnectionNotice, QuestionFrame } from "./QuestionFrame";
import { TicketTypesField } from "./TicketTypes";

const texts = [
  {
    title: "Qual é a cara dele?",
    help: "A capa aparece no site, na página do evento e no ingresso.",
  },
  {
    title: "Quais ingressos você vende?",
    help: "A taxa de serviço é paga por quem compra, por cima do preço.",
  },
  {
    title: "O que o público precisa saber?",
    help: "Aparece na página do evento, antes da compra.",
  },
] as const;

/**
 * Figma: Evento · Novo, the last three questions (SPEC-015 §6, C1) at
 * `/producer/events/[id]/details?passo=N`: the cover, the ticket types and the texts. Each one may stay
 * empty; the cover and the types are saved as they are sent, and the texts on "Concluir" (`PATCH`, only
 * what changed), which opens the event page.
 */
export function EventDetailsScreen({ eventId }: { eventId: string }) {
  const entry = useEvent(eventId);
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
  if (entry.status !== "ready") {
    return <ProducerLoading />;
  }
  return <Details event={entry.event} />;
}

function Details({ event }: { event: EventDetail }) {
  const flow = useEventFlow();
  const router = useRouter();
  const params = useSearchParams();
  // The draft exists and every detail is optional, so any question opens, also on a reload (§6).
  const route = resolvePasso(parsePasso(params.get("passo")), DETAILS_PASSOS, DETAILS_PASSOS);
  const redirect = route.kind === "redirect" ? detailsHref(event.id, route.passo) : null;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (redirect !== null) {
      router.replace(redirect);
    }
  }, [redirect, router]);

  if (route.kind === "redirect") {
    return null;
  }

  const passo = route.passo;
  const question = DRAFT_PASSOS + passo;
  const ours = flow.createdId === event.id;
  // Back from the cover is the creation in this flow; opened straight here, the event page.
  const back = (): void =>
    flow.back(
      detailsHref(event.id, passo),
      passo > 1
        ? detailsHref(event.id, passo - 1)
        : ours
          ? newEventStepHref(DRAFT_PASSOS)
          : eventHref(event.id),
    );

  const form = flow.texts(event.id) ?? textsFromEvent(event);
  const cover = flow.cover(event.id);
  const uploading = cover.status === "uploading";

  const submit = async (): Promise<void> => {
    if (uploading || saving) {
      return;
    }
    if (passo < DETAILS_PASSOS) {
      flow.go(detailsHref(event.id, passo + 1));
      return;
    }
    setSaving(true);
    setFailed(false);
    const result = await flow.saveEvent(event.id, textsChanges(event, form));
    setSaving(false);
    if (result.ok) {
      flow.go(eventHref(event.id));
    } else if (result.problem.kind === "gone") {
      router.replace(eventsHref);
    } else {
      setFailed(true);
    }
  };

  let notice: ReactNode = null;
  if (failed) {
    notice = <ConnectionNotice onRetry={() => void submit()} retrying={saving} />;
  } else if (passo === 1 && cover.status === "failed") {
    notice = <ConnectionNotice onRetry={() => flow.retryCover(event.id)} />;
  }

  const sent = event.coverUrl !== null && !uploading;
  const empty = [
    event.coverUrl === null,
    event.ticketTypes.length === 0,
    form.description.trim() === "" && form.refundPolicy.trim() === "",
  ][passo - 1];

  let fields: ReactNode;
  if (passo === 1) {
    fields = (
      <>
        <CoverUpload event={event} />
        {sent && event.coverUrl !== null ? (
          <CoverPlaces src={event.coverUrl} className="rise beside:hidden" />
        ) : null}
      </>
    );
  } else if (passo === 2) {
    fields = <TicketTypesField event={event} />;
  } else {
    fields = <TextsFields form={form} onChange={(next) => flow.setTexts(event.id, next)} />;
  }

  return (
    <QuestionFrame
      question={question}
      {...(texts[passo - 1] ?? texts[0])}
      preview={{
        ...previewTexts(draftFromEvent(event), event.ticketTypes),
        coverUrl: event.coverUrl,
        category: event.category,
      }}
      notice={notice}
      action={questionAction(question, { created: true, empty: empty ?? false })}
      saving={saving || uploading}
      // The creation's questions are in this page's memory only when the draft was created here.
      reachable={(target) => target > DRAFT_PASSOS || ours}
      onQuestion={(target) => flow.go(questionHref(target, event.id), target > question ? 1 : -1)}
      onSubmit={() => void submit()}
      onBack={back}
      aside={
        sent && event.coverUrl !== null ? (
          <CoverPlaces
            src={event.coverUrl}
            className="rise mt-16 hidden w-search-field shrink-0 beside:flex"
          />
        ) : null
      }
    >
      {fields}
    </QuestionFrame>
  );
}
