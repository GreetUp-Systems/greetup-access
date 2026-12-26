import { ArchLoader } from "@access/ui/components/arch-loader";
import { ArchProgress } from "@access/ui/components/arch-progress";
import { Button } from "@access/ui/components/button";
import { cn } from "@access/ui/lib/utils";
import { Check, TriangleAlert } from "lucide-react";
import Link from "next/link";

import {
  currentSetupStep,
  type SetupStep,
  type SetupStepState,
} from "../../_lib/producer/dashboard";

const receivingHref = "/producer/receiving";
const now = "Agora";

const marks: Record<SetupStepState, string> = {
  done: "bg-glass-tint-success text-icon-success",
  current: "bg-bg-accent text-text-on-accent",
  in_progress: "bg-bg-accent-subtle text-icon-accent",
  pending: "border border-border-strong text-text-secondary",
  attention: "bg-bg-warning text-text-on-accent",
  error: "bg-bg-danger-subtle text-icon-danger",
};

/** Figma: Etapa da configuração (650:12261): Feita, Agora and Pendente, and the states of a wait. */
function SetupRow({ step, number }: { step: SetupStep; number: number }) {
  const current = step.state === "current";
  return (
    <li
      aria-current={current ? "step" : undefined}
      className="flex min-h-control-lg items-center gap-3 border-b border-border-subtle py-3 last:border-b-0 last:pb-0"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-status-m shrink-0 items-center justify-center rounded-full type-body-s [&>svg]:size-icon-sm",
          marks[step.state],
        )}
      >
        {step.state === "done" ? (
          <Check />
        ) : step.state === "error" ? (
          <TriangleAlert />
        ) : step.state === "in_progress" ? (
          <ArchLoader size="s" />
        ) : (
          number
        )}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1",
          current ? "type-body-m-strong text-text-primary" : "type-body-m text-text-secondary",
        )}
      >
        {step.title}
      </span>
      <span className="max-w-1/2 text-right type-body-s text-text-tertiary">
        {current ? now : step.detail}
      </span>
    </li>
  );
}

/**
 * Figma: Configuração (298:3589, 298:4040): what is left before selling. The arch counts the steps
 * that are ready, the step of now is the only one with a button, and the list has them all
 * (SPEC-015 L5).
 */
export function SetupCard({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((step) => step.state === "done").length;
  const step = currentSetupStep(steps);
  const description =
    "Você já pode montar eventos. Publicar fica liberado quando a verificação for aprovada.";
  return (
    <section
      aria-label="Configuração"
      className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-surface p-5 md:gap-6 md:p-8"
    >
      <div className="flex items-center gap-3 md:gap-8">
        <ArchProgress
          size="l"
          value={(done / steps.length) * 100}
          reading={`${done} de ${steps.length}`}
          caption="etapas"
          aria-label="Configuração"
          aria-valuetext={`${done} de ${steps.length} etapas`}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="type-heading-h3 text-text-primary md:type-heading-h2">
            Termine a configuração para vender
          </h2>
          <p className="hidden type-body-m text-text-secondary md:block">{description}</p>
        </div>
      </div>
      <p className="type-body-m text-text-secondary md:hidden">{description}</p>

      {step === null ? null : (
        <div className="flex flex-col gap-4 rounded-lg bg-bg-subtle p-4 md:flex-row md:items-center">
          <div className="flex min-w-0 flex-1 flex-col gap-0-5">
            <span className="type-body-l-strong text-text-primary">{step.title}</span>
            {step.detail === now ? null : (
              <span className="type-body-m text-text-secondary">{step.detail}</span>
            )}
          </div>
          {step.state === "in_progress" ? null : (
            <Button asChild variant="inverse">
              <Link href={receivingHref}>
                {step.state === "error" ? "Ver detalhes" : "Continuar"}
              </Link>
            </Button>
          )}
        </div>
      )}

      <ol className="flex flex-col">
        {steps.map((item, index) => (
          <SetupRow key={item.key} step={item} number={index + 1} />
        ))}
      </ol>
    </section>
  );
}
