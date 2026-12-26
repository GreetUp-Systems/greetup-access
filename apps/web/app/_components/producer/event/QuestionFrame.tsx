"use client";

import { ActionBar } from "@access/ui/components/action-bar";
import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { EventPreview } from "@access/ui/components/event-preview";
import { StepSegments } from "@access/ui/components/step-segments";
import { DESKTOP_QUERY } from "@access/ui/hooks/use-media-query";
import { cn } from "@access/ui/lib/utils";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useId, useRef } from "react";

import type { EventCategory } from "../../../_lib/api/producer";
import { categoryIcons } from "../../../_lib/event-categories";
import { draftsHref, eventsHref, questions } from "../../../_lib/producer/event-flow";
import type { PreviewTexts } from "../../../_lib/producer/event-preview";
import { type DraftKeeping, useEventFlow } from "./EventFlowProvider";
import { EventLight } from "./EventLight";

/** "Salvando" and "Rascunho salvo", beside the desktop's title. */
function Keeping({ keeping }: { keeping: DraftKeeping }) {
  return (
    <p
      role="status"
      className="hidden items-center gap-1-5 type-body-m-strong text-text-success md:flex [&_svg]:size-icon-sm"
    >
      {keeping === "saved" ? <Check aria-hidden className="text-icon-success" /> : null}
      {keeping === "none" ? "" : keeping === "saving" ? "Salvando" : "Rascunho salvo"}
    </p>
  );
}

/** The phone's notice that the draft is kept, once, over the button. */
function KeptToast() {
  return (
    <Alert tone="success" className="rise fixed inset-x-4 bottom-24 z-20 w-auto md:hidden">
      <AlertDescription>Rascunho salvo. O resto pode ficar para depois.</AlertDescription>
    </Alert>
  );
}

/**
 * The error toast of a call that did not go (SPEC-015 §6: the network, 5xx and 503): the system's
 * "Sem conexão" (430:17034) with "Tentar de novo"; what was typed stays on the screen.
 */
export function ConnectionNotice({
  onRetry,
  retrying = false,
  className,
}: {
  onRetry: () => void;
  retrying?: boolean;
  className?: string;
}) {
  return (
    <Alert
      tone="danger"
      className={className}
      action={
        <Button variant="ghost" size="s" loading={retrying} onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    >
      <AlertTitle>Sem conexão</AlertTitle>
      <AlertDescription>
        Não conseguimos falar com o Access. Confira a internet e tente de novo.
      </AlertDescription>
    </Alert>
  );
}

interface QuestionFrameProps {
  /** 1 to 6. */
  question: number;
  title: string;
  help?: string;
  preview: PreviewTexts & { coverUrl: string | null; category: EventCategory | null };
  /** A notice of the page, above the question. */
  notice?: ReactNode;
  action: string;
  saving?: boolean;
  /** Whether a question can be opened by the progress. */
  reachable: (question: number) => boolean;
  onQuestion: (question: number) => void;
  onSubmit: () => void;
  onBack: () => void;
  /** Beside the question on the desktop, in place of the poster (the cover's places). */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * Figma: Evento · Novo (681:13662 to 682:18101), a question of the creation (SPEC-015 C1, C2): the
 * progress at the top, the event that takes shape beside the question on the desktop and over it on the
 * phone, and one button. The cover's question has no preview: the picture is the field.
 */
export function QuestionFrame({
  question,
  title,
  help,
  preview,
  notice,
  action,
  saving = false,
  reachable,
  onQuestion,
  onSubmit,
  onBack,
  aside,
  children,
}: QuestionFrameProps) {
  const flow = useEventFlow();
  const formId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shown = useRef<number | null>(null);
  const Icon = preview.category === null ? null : categoryIcons[preview.category];
  const picture = { ...preview, icon: Icon === null ? null : <Icon /> };
  const covering = question === 4;
  const { keeping } = flow;

  // The next question is read from its title; the name is ready to be written on the desktop.
  useEffect(() => {
    const first = shown.current === null;
    shown.current = question;
    if (question === 1 && window.matchMedia(DESKTOP_QUERY).matches) {
      document.getElementById("event-name")?.focus({ preventScroll: true });
    } else if (!first) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [question]);

  return (
    <div className="flex flex-col gap-5 pb-20 md:gap-10 md:pb-0">
      <EventLight coverUrl={preview.coverUrl} />
      <header className="flex h-control-md items-center gap-4">
        <Button variant="glass" size="icon-glass" aria-label="Voltar" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <p className="hidden min-w-0 flex-1 truncate type-heading-h4 text-text-primary md:block">
          Novo evento
        </p>
        <Keeping keeping={keeping} />
        <StepSegments
          steps={questions}
          current={question}
          reachable={reachable}
          onSelect={onQuestion}
          className="min-w-0 flex-1 md:w-section-aside md:flex-initial"
        />
        <span aria-hidden className="type-body-m-strong text-text-secondary tabular-nums md:hidden">
          {question} de {questions.length}
        </span>
        <Button asChild variant="ghost" className="hidden md:inline-flex">
          {flow.createdId === null && question <= 3 ? (
            <Link href={eventsHref}>Sair</Link>
          ) : (
            <Link href={draftsHref}>Terminar depois</Link>
          )}
        </Button>
      </header>
      <div className="room flex flex-col gap-5 md:gap-8">
        {covering ? null : (
          <EventPreview
            layout="strip"
            {...picture}
            className={cn("md:max-w-question beside:hidden", question === 2 && "strip-when-tall")}
          />
        )}
        <div className={cn("flex items-start gap-10", !covering && "md:justify-between")}>
          <form
            id={formId}
            noValidate
            data-scene="question"
            aria-labelledby={`${formId}-title`}
            className={cn(
              "flex w-full min-w-0 flex-col gap-5 md:gap-6",
              covering ? "md:max-w-cover-stage" : "md:max-w-question",
            )}
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            <div className="flex flex-col gap-2">
              <h1
                ref={titleRef}
                id={`${formId}-title`}
                tabIndex={-1}
                className="type-heading-h2 text-balance text-text-primary outline-none md:type-heading-h1"
              >
                {title}
              </h1>
              {help === undefined ? null : (
                <p className="type-body-m text-text-secondary">{help}</p>
              )}
            </div>
            {notice}
            {children}
            <div className="hidden gap-2 md:flex">
              {question === 1 ? null : (
                <Button variant="ghost" size="l" onClick={onBack}>
                  Voltar
                </Button>
              )}
              <Button type="submit" variant="inverse" size="l" loading={saving}>
                {action}
              </Button>
            </div>
          </form>
          {covering ? (
            aside
          ) : (
            <EventPreview
              layout="poster"
              {...picture}
              className="sticky top-8 hidden w-dashboard-aside shrink-0 beside:block"
            />
          )}
        </div>
      </div>
      {flow.justKept ? <KeptToast /> : null}
      <ActionBar data-scene="action" className="fixed inset-x-4 bottom-4 z-20 md:hidden">
        <Button type="submit" form={formId} variant="inverse" loading={saving}>
          {action}
        </Button>
      </ActionBar>
    </div>
  );
}
