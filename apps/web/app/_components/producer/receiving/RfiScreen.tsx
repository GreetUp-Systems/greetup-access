"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { DocumentField } from "@access/ui/components/document-field";
import { Field, FieldError, FieldLabel } from "@access/ui/components/field";
import { NativeSelect, NativeSelectOption } from "@access/ui/components/native-select";
import { Skeleton } from "@access/ui/components/skeleton";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId } from "react";

import type { RfiField } from "../../../_lib/api/onboarding";
import { formatDayMonth } from "../../../_lib/format";
import { onboardingFileAccept } from "../../../_lib/producer/onboarding-files";
import { fieldMessages } from "../../../_lib/producer/receiving-data";
import { parsePasso, receivingRoot } from "../../../_lib/producer/receiving-flow";
import { rfiConsequence } from "../../../_lib/producer/receiving-result";
import {
  resolveRfiRoute,
  rfiFieldKind,
  rfiFieldProblem,
  rfiHref,
  rfiProblemMessage,
  rfiQuestionCount,
  rfiSectionProblems,
  rfiSectionsDone,
} from "../../../_lib/producer/rfi";
import { TextSkeleton } from "../../TextSkeleton";
import { useProducer } from "../ProducerContext";
import { AnswerField } from "./AnswerField";
import { documentFormats } from "./DocumentsScreen";
import { FormFrame } from "./FormFrame";
import { useReceiving } from "./ReceivingProvider";
import { BlindPayMessage, BlindPayMessageSkeleton, useReceivingResult } from "./ReceivingResult";
import { useRfi } from "./RfiProvider";
import { TextField } from "./TextField";

const stage = "Pedido da BlindPay";
const title = "A BlindPay pediu";

/** Up to here the options of a list are in sight; past it, the browser's own list (F15). */
const optionsInSight = 12;

/** One field of a section, as §6 maps it: options, an Envio de documento or a Campo de texto. */
function RfiFieldInput({ field, id }: { field: RfiField; id: string }) {
  const rfi = useRfi();
  const problem = rfi.errors[field.key];
  const kind = rfiFieldKind(field);
  const message = problem === undefined ? null : rfiProblemMessage(problem, kind);
  const value = rfi.draft.values[field.key] ?? "";

  // A corrected field loses its error at once; a new one only shows when leaving it.
  const change = (next: string): void => {
    rfi.setValue(field.key, next);
    if (problem !== undefined) {
      const draft = { ...rfi.draft, values: { ...rfi.draft.values, [field.key]: next } };
      if (rfiFieldProblem(field, draft) === null) {
        rfi.setErrors({ [field.key]: null });
      }
    }
  };

  if (kind === "file") {
    const row = rfi.rows[field.key];
    const state = row?.state ?? "empty";
    const waiting = state === "uploading" && message !== null;
    return (
      <div className="flex flex-col gap-2">
        <p className="type-body-m-strong text-text-primary">{field.label}</p>
        <DocumentField
          state={state === "empty" && message !== null ? "error" : state}
          shape="proof"
          compact
          label={field.label}
          formats={documentFormats}
          previewUrl={row?.previewUrl ?? null}
          fileName={row?.fileName ?? null}
          progress={row?.progress ?? 0}
          error={row?.error ?? (waiting ? fieldMessages.uploading : message)}
          accept={onboardingFileAccept.document}
          onFileSelect={(file) => rfi.chooseFile(field.key, file)}
        />
      </div>
    );
  }

  const items = field.items ?? [];
  if (kind === "list" && items.length <= optionsInSight) {
    return (
      <AnswerField
        id={id}
        label={field.label}
        showLabel
        format="pill"
        options={items}
        value={value}
        error={message}
        onChange={change}
      />
    );
  }

  if (kind === "list") {
    return (
      <Field>
        <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
        <NativeSelect
          id={id}
          size="l"
          value={value}
          aria-invalid={message === null ? undefined : true}
          aria-describedby={message === null ? undefined : `${id}-error`}
          onChange={(event) => change(event.target.value)}
        >
          <NativeSelectOption value="" disabled>
            Escolha
          </NativeSelectOption>
          {items.map((item) => (
            <NativeSelectOption key={item.value} value={item.value}>
              {item.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {message === null ? null : <FieldError id={`${id}-error`}>{message}</FieldError>}
      </Field>
    );
  }

  return (
    <TextField
      id={id}
      label={field.label}
      size="l"
      autoComplete="off"
      maxLength={5000}
      value={value}
      error={message}
      onChange={(event) => change(event.target.value)}
      onBlur={() => {
        // The format shows when leaving a filled field; an empty one waits for "Continuar".
        if (value.trim() !== "") {
          rfi.setErrors({ [field.key]: rfiFieldProblem(field, rfi.draft) });
        }
      }}
    />
  );
}

/** The submission that did not go (Pergunta 3 · Falha ao enviar, 548:12936 and 544:10487). */
function SubmissionNotice({ passo }: { passo: number }) {
  const rfi = useRfi();
  if (!rfi.submission.failed) {
    return null;
  }
  return (
    <Alert
      tone="danger"
      action={
        <Button
          variant="ghost"
          size="s"
          loading={rfi.submission.sending}
          onClick={() => void rfi.submit(passo)}
        >
          Tentar de novo
        </Button>
      }
    >
      <AlertTitle>Não deu para enviar a resposta</AlertTitle>
      <AlertDescription>
        Suas respostas continuam aqui. Tente de novo em instantes.
      </AlertDescription>
    </Alert>
  );
}

/**
 * Figma: Pedido da BlindPay (708:26077, 708:29721; SPEC-015 §6, R10, F15), one section per screen, at
 * `/producer/receiving/rfi?passo=N`: each "Continuar" checks the section and is a new history entry; the
 * last one sends the whole answer at once. Without a request to answer, the root shows what there is.
 */
export function RfiScreen() {
  const { producer } = useProducer();
  const flow = useReceiving();
  const rfi = useRfi();
  const router = useRouter();
  const params = useSearchParams();
  const result = useReceivingResult();
  const idPrefix = useId();

  const read = rfi.read;
  const pending =
    result === "rfi" && read.status === "loaded" && read.rfi?.status === "pending"
      ? read.rfi
      : null;
  const asked = parsePasso(params.get("passo"));
  const total = pending === null ? 1 : rfiQuestionCount(pending);
  const done = pending === null ? 0 : Math.min(rfiSectionsDone(pending, rfi.draft), rfi.confirmed);
  const route = resolveRfiRoute(total, done, asked);
  let redirect: string | null = null;
  if (result !== "rfi") {
    redirect = receivingRoot;
  } else if (pending !== null && route.kind === "redirect") {
    redirect = route.href;
  }

  useEffect(() => {
    if (redirect !== null) {
      router.replace(redirect);
    }
  }, [redirect, router]);

  if (redirect !== null) {
    return null;
  }

  const passo = route.kind === "show" ? route.passo : 1;
  const consequence = rfiConsequence(producer);
  const frame = {
    href: rfiHref(asked),
    stage,
    title,
    onBack: () => flow.back(passo > 1 ? rfiHref(passo - 1) : receivingRoot),
  };

  if (pending === null) {
    return (
      <FormFrame
        {...frame}
        help={consequence}
        action="Continuar"
        disabled
        onSubmit={() => false}
        {...(read.status === "failed" ? { notice: <LoadFailedNotice /> } : {})}
      >
        {read.status === "failed" ? null : (
          <>
            <BlindPayMessageSkeleton />
            <div className="flex flex-col gap-2">
              <TextSkeleton text="Pergunta da BlindPay" type="type-body-m-strong" />
              <Skeleton className="h-control-lg w-full rounded-md" />
            </div>
          </>
        )}
      </FormFrame>
    );
  }

  const section = pending.request[passo - 1];
  const last = passo === total;
  const submit = (): boolean => {
    const problems = section === undefined ? {} : rfiSectionProblems(section, rfi.draft);
    if (section !== undefined && Object.keys(problems).length > 0) {
      rfi.setErrors(
        Object.fromEntries(section.fields.map((field) => [field.key, problems[field.key] ?? null])),
      );
      return false;
    }
    rfi.confirm(passo);
    if (last) {
      void rfi.submit(passo);
    } else {
      flow.go(rfiHref(passo + 1));
    }
    return true;
  };

  return (
    <FormFrame
      {...frame}
      {...(total > 1
        ? {
            questions: pending.request.map((asks, index) => `${index + 1}. ${asks.title}`),
            current: passo,
            onQuestion: (question: number) => flow.go(rfiHref(question)),
          }
        : {})}
      help={
        <>
          Responda até {formatDayMonth(pending.expiresAt)}. {consequence}
          <span className="hidden md:inline">
            {" "}
            A mensagem é da equipe de verificação, como ela escreveu.
          </span>
        </>
      }
      notice={<SubmissionNotice passo={passo} />}
      action={last ? "Enviar resposta" : "Continuar"}
      loading={rfi.submission.sending}
      {...(last ? { note: "A resposta é enviada de uma vez só." } : {})}
      onSubmit={submit}
    >
      {section === undefined ? null : (
        <>
          <BlindPayMessage label={section.title} messages={[section.description]} />
          {section.fields.map((field, index) => (
            <RfiFieldInput key={field.key} field={field} id={`${idPrefix}-${index}`} />
          ))}
        </>
      )}
    </FormFrame>
  );
}

/** Pendência · Falha ao carregar: the request is read again. */
function LoadFailedNotice() {
  const { reload } = useRfi();
  return (
    <Alert
      tone="danger"
      action={
        <Button variant="ghost" size="s" onClick={reload}>
          Tentar de novo
        </Button>
      }
    >
      <AlertTitle>Não deu para carregar o pedido</AlertTitle>
      <AlertDescription>Confira sua conexão e tente de novo.</AlertDescription>
    </Alert>
  );
}
