"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { EventCategory } from "../../../_lib/api/producer";
import type { EventFormField } from "../../../_lib/producer/event-errors";
import {
  detailsHref,
  DRAFT_PASSOS,
  eventsHref,
  newEventStepHref,
  questionAction,
  questionHref,
  resolvePasso,
} from "../../../_lib/producer/event-flow";
import {
  capacityProblem,
  type DraftField,
  draftPassoProblems,
  draftPassosDone,
  nameProblems,
} from "../../../_lib/producer/event-form";
import { previewTexts } from "../../../_lib/producer/event-preview";
import type { ScheduleField } from "../../../_lib/producer/event-schedule";
import { parsePasso } from "../../../_lib/producer/receiving-flow";
import { seatsInTypes } from "../../../_lib/producer/ticket-types";
import { CapacityField, LocationFields, NameFields } from "./EventFields";
import { useEventFlow } from "./EventFlowProvider";
import { ConnectionNotice, QuestionFrame } from "./QuestionFrame";
import { SchedulePicker } from "./SchedulePicker";
import { useFieldErrors } from "./useFieldErrors";

/** The question of each field of the draft, for an error the API answers on "Criar rascunho". */
const questionOfField: Partial<Record<EventFormField, number>> = {
  name: 1,
  category: 1,
  startDate: 2,
  endDate: 2,
  capacity: 3,
};

const titles = ["Como se chama o evento?", "Quando vai ser?", "Onde vai ser?"] as const;

/**
 * Figma: Evento · Novo, the draft's three questions (SPEC-015 §6, C1) at
 * `/producer/events/new?passo=N`: the name and the category, when, and where and how many people. Each
 * "Continuar" is a new history entry, so the back of the browser and of the phone goes back a question
 * with what was answered. "Criar rascunho" creates the draft and goes on to the cover; back here from
 * there, the third question says "Continuar" and saves the changes instead of creating another draft.
 */
export function CreateEventScreen() {
  const flow = useEventFlow();
  const router = useRouter();
  const params = useSearchParams();
  const { draft, createdId } = flow;
  const asked = parsePasso(params.get("passo"));
  const done = Math.min(draftPassosDone(draft), flow.draftConfirmed);
  const route = resolvePasso(asked, done, DRAFT_PASSOS);
  const redirect = route.kind === "redirect" ? newEventStepHref(route.passo) : null;
  const { errors, settle, leave, showAll, set } = useFieldErrors<DraftField>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const nameRef = useRef<HTMLTextAreaElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const capacityRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (redirect !== null) {
      router.replace(redirect);
    }
  }, [redirect, router]);

  if (route.kind === "redirect") {
    return null;
  }

  const passo = route.passo;
  const href = newEventStepHref(passo);
  const created = createdId === null ? undefined : flow.entry(createdId);
  const event = created?.status === "ready" ? created.event : null;
  const seats = seatsInTypes(event?.ticketTypes ?? []);
  const problemsOf = (question: number, form = draft) =>
    draftPassoProblems(form, question, new Date(), seats);

  const back = (): void => {
    if (passo === 1) {
      router.push(eventsHref);
    } else {
      flow.back(href, newEventStepHref(passo - 1));
    }
  };

  const change = (fields: Parameters<typeof flow.setDraft>[0]): void => {
    flow.setDraft(fields);
    settle(problemsOf(passo, { ...draft, ...fields }));
  };

  const submit = async (): Promise<void> => {
    // A second Enter or touch while the draft is on its way would create another one.
    if (saving) {
      return;
    }
    const problems = problemsOf(passo);
    showAll(problems);
    if (Object.keys(problems).length > 0) {
      if (passo === 1) {
        (problems.name === undefined ? categoryRef : nameRef).current?.focus();
      } else if (passo === 3) {
        capacityRef.current?.focus();
      }
      return;
    }
    flow.confirmDraft(passo);
    if (passo < DRAFT_PASSOS) {
      flow.go(newEventStepHref(passo + 1));
      return;
    }
    // Every question is checked again: the start may have passed while the producer answered.
    const earlier = [1, 2].find((step) => Object.keys(problemsOf(step)).length > 0);
    if (earlier !== undefined) {
      flow.go(newEventStepHref(earlier), -1);
      return;
    }
    setSaving(true);
    setFailed(false);
    const result = await flow.saveDraft();
    setSaving(false);
    if (result.ok) {
      flow.go(detailsHref(result.event.id));
      return;
    }
    const problem = result.problem;
    if (problem.kind !== "field") {
      setFailed(true);
      return;
    }
    const at = questionOfField[problem.field] ?? passo;
    set(problem.field as DraftField, problem.message);
    if (at !== passo) {
      flow.go(newEventStepHref(at), -1);
    }
  };

  const reachable = (question: number): boolean =>
    question <= DRAFT_PASSOS ? question <= done + 1 : createdId !== null;

  let fields;
  if (passo === 1) {
    fields = (
      <NameFields
        name={draft.name}
        category={draft.category}
        errors={errors}
        nameRef={nameRef}
        categoryRef={categoryRef}
        onName={(name) => change({ name })}
        onNameBlur={() => leave("name", nameProblems(draft), draft.name.trim() !== "")}
        onCategory={(category: EventCategory) => change({ category })}
      />
    );
  } else if (passo === 2) {
    const scheduleErrors: Partial<Record<ScheduleField, string>> = errors;
    fields = <SchedulePicker fields={draft} errors={scheduleErrors} onChange={change} />;
  } else {
    fields = (
      <>
        <LocationFields form={draft} onChange={change} />
        <CapacityField
          value={draft.capacity}
          error={errors.capacity}
          inputRef={capacityRef}
          onChange={(capacity) => change({ capacity })}
          onBlur={() => {
            const problem = capacityProblem(draft.capacity, seats);
            leave("capacity", problem === null ? {} : { capacity: problem }, draft.capacity !== "");
          }}
        />
      </>
    );
  }

  return (
    <QuestionFrame
      question={passo}
      title={titles[passo - 1] ?? ""}
      preview={{
        ...previewTexts(draft, event?.ticketTypes ?? []),
        coverUrl: event?.coverUrl ?? null,
        category: draft.category,
      }}
      notice={failed ? <ConnectionNotice onRetry={() => void submit()} retrying={saving} /> : null}
      action={questionAction(passo, { created: createdId !== null, empty: false })}
      saving={saving}
      reachable={reachable}
      onQuestion={(question) =>
        flow.go(questionHref(question, createdId), question > passo ? 1 : -1)
      }
      onSubmit={() => void submit()}
      onBack={back}
    >
      {fields}
    </QuestionFrame>
  );
}
