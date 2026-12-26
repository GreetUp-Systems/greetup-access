"use client";

import { ActionBar } from "@access/ui/components/action-bar";
import { Button } from "@access/ui/components/button";
import { StepSegments } from "@access/ui/components/step-segments";
import { DESKTOP_QUERY } from "@access/ui/hooks/use-media-query";
import { cn } from "@access/ui/lib/utils";
import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from "react";

import { receivingRoot } from "../../../_lib/producer/receiving-flow";
import { useReceiving } from "./ReceivingProvider";

const useBrowserLayoutEffect = typeof window === "undefined" ? () => undefined : useLayoutEffect;

/** What can take the focus in a field that has a problem: the input, an option or the file's button. */
const problemSelector =
  '[aria-invalid="true"]:is(input, select), [data-invalid] input, [data-state="error"] button';

interface FormFrameProps {
  /** This screen's address, one for each question. */
  href: string;
  /** The step: "Seus dados". */
  stage: string;
  /** The questions of the step; without them (the terms, one question) there is no progress. */
  questions?: readonly string[];
  /** 1-based. */
  current?: number;
  onQuestion?: (question: number) => void;
  title: string;
  help?: ReactNode;
  /** A notice of the page, over the answers. */
  notice?: ReactNode;
  action: string;
  actionIcon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** Under the answers, in Body/S. */
  note?: string;
  /** On the phone the note gives its room to a notice, so the question still fits (R10). */
  noteOnPhone?: boolean;
  /** Goes on, or says no (false): the first field to correct takes the focus. */
  onSubmit: () => boolean | undefined;
  onBack: () => void;
  /** Beside the question, with the room for it: the registration. */
  aside?: ReactNode;
  children?: ReactNode;
}

/**
 * Figma: the forms of the Recebimento (706:20867, 708:26881; SPEC-015 F7), a question of the terms, of Seus dados, of Documentos or of
 * BlindPay's request: the way back, the step and its progress at the top, the question and one button, which
 * the phone keeps at the bottom. "Sair" leaves to the summary, with what was filled kept.
 */
export function FormFrame({
  href,
  stage,
  questions,
  current = 1,
  onQuestion,
  title,
  help,
  notice,
  action,
  actionIcon,
  loading = false,
  disabled = false,
  note,
  noteOnPhone = true,
  onSubmit,
  onBack,
  aside,
  children,
}: FormFrameProps) {
  const { arrived, go } = useReceiving();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shown = useRef<string | null>(null);

  useBrowserLayoutEffect(() => arrived(href), [arrived, href]);

  // The next question is read from its title; on the desktop, its first empty field is ready to be written.
  useEffect(() => {
    const first = shown.current === null;
    shown.current = href;
    const field = formRef.current?.querySelector<HTMLInputElement>(
      'input:not([type="radio"], [type="file"])',
    );
    if (window.matchMedia(DESKTOP_QUERY).matches && field?.value === "") {
      field.focus({ preventScroll: true });
    } else if (!first) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [href]);

  const submit = (): void => {
    if (onSubmit() === false) {
      // After the errors are on the screen.
      setTimeout(() => formRef.current?.querySelector<HTMLElement>(problemSelector)?.focus(), 0);
    }
  };
  const button = (
    <>
      {action}
      {actionIcon}
    </>
  );

  return (
    <div className="flex flex-col gap-5 pb-20 md:gap-10 md:pb-0">
      <div aria-hidden className="receiving-light" />
      <header className="flex h-control-md items-center gap-4">
        <Button variant="glass" size="icon-glass" aria-label="Voltar" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <p
          className={cn(
            // The progress gives the room when there is little: the name is read whole.
            "min-w-0 truncate type-body-l-strong text-text-primary md:mr-auto md:flex-none md:type-heading-h4",
            questions === undefined ? "flex-1" : "hidden md:block",
          )}
        >
          {stage}
        </p>
        {questions === undefined ? null : (
          <>
            <StepSegments
              steps={questions}
              current={current}
              reachable={(question) => question < current}
              onSelect={(question) => onQuestion?.(question)}
              className="min-w-0 flex-1 md:w-section-aside md:flex-initial"
            />
            <span
              aria-hidden
              className="type-body-m-strong text-text-secondary tabular-nums md:hidden"
            >
              {current} de {questions.length}
            </span>
          </>
        )}
        <Button variant="ghost" className="hidden md:inline-flex" onClick={() => go(receivingRoot)}>
          Sair
        </Button>
      </header>
      <div className="room">
        <div className="flex items-start gap-10 md:justify-between">
          <form
            ref={formRef}
            id={formId}
            noValidate
            data-scene="question"
            aria-labelledby={`${formId}-title`}
            className="flex w-full min-w-0 flex-col gap-5 md:max-w-question md:gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (!disabled && !loading) {
                submit();
              }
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
                <p className="type-body-m text-pretty text-text-secondary">{help}</p>
              )}
            </div>
            {notice}
            {children}
            {note === undefined ? null : (
              <p
                className={cn(
                  "type-body-s text-pretty text-text-secondary",
                  !noteOnPhone && "hidden md:block",
                )}
              >
                {note}
              </p>
            )}
            <div className="hidden gap-2 md:flex">
              <Button variant="ghost" size="l" onClick={onBack}>
                Voltar
              </Button>
              <Button
                type="submit"
                variant="inverse"
                size="l"
                loading={loading}
                disabled={disabled}
              >
                {button}
              </Button>
            </div>
          </form>
          {aside === undefined ? null : (
            <div
              data-scene="card"
              className="sticky top-8 hidden w-dashboard-aside shrink-0 beside:block"
            >
              {aside}
            </div>
          )}
        </div>
      </div>
      <ActionBar data-scene="action" className="fixed inset-x-4 bottom-4 z-20 md:hidden">
        <Button type="submit" form={formId} variant="inverse" loading={loading} disabled={disabled}>
          {button}
        </Button>
      </ActionBar>
    </div>
  );
}
