import { Status } from "@access/ui/components/status";
import { StepArch } from "@access/ui/components/step-arch";
import { cn } from "@access/ui/lib/utils";
import { type ReactNode, useId } from "react";

import type { SetupStep } from "../../../_lib/producer/dashboard";

/** The hero's button: as wide as it under the arch, its own size beside it. */
export const heroActionClassName = "mt-2 w-full hero-wide:w-auto";

/**
 * Figma: Recebimento, the hero of the main screen (SPEC-015 15H, F1, F2): the arch says how far the
 * setup is, and beside it (under it, without the room) is what comes now, with one button.
 */
export function ReceivingHero({
  steps,
  status,
  title,
  description,
  children,
  action,
}: {
  steps: readonly SetupStep[];
  /** The verification's Status; none while the producer still fills the steps. */
  status?: "in_review" | "pending" | "approved" | "rejected";
  title: string;
  description: ReactNode;
  /** What BlindPay said, or a failure to read it. */
  children?: ReactNode;
  action?: ReactNode;
}) {
  const titleId = useId();
  const hasDetail = children !== undefined && children !== null;
  return (
    <section
      aria-labelledby={titleId}
      aria-live="polite"
      className="hero rounded-xl border border-border-subtle bg-bg-surface"
    >
      <div className="flex flex-col items-center gap-6 px-5 pt-8 pb-5 text-center hero-wide:flex-row hero-wide:gap-12 hero-wide:p-10 hero-wide:text-left">
        <StepArch
          aria-label="Etapas"
          states={steps.map((step) => step.state)}
          caption="etapas prontas"
          // With something of BlindPay's to read, the phone's arch gives room: the button stays in sight.
          className={cn(hasDetail ? "w-arch-m" : "w-arch-l", "hero-wide:w-arch-xl")}
        />
        <div
          key={title}
          className="flex w-full min-w-0 flex-col items-center gap-3 rise hero-wide:flex-1 hero-wide:items-start"
        >
          {status === undefined ? null : <Status status={status} size="m" />}
          <h2
            id={titleId}
            className="type-heading-h3 text-balance text-text-primary hero-wide:type-heading-h2"
          >
            {title}
          </h2>
          {description === null ? null : (
            <p className="w-full max-w-question type-body-m text-pretty text-text-secondary hero-wide:type-body-l">
              {description}
            </p>
          )}
          {hasDetail ? <div className="w-full text-left">{children}</div> : null}
          {action}
        </div>
      </div>
    </section>
  );
}
