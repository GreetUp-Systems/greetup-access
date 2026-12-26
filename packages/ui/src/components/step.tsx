import { cva } from "class-variance-authority";
import { Check, Clock, X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Etapa (294:71). One step of a list (the setup of the receiving account): a 24 indicator with
 * the number or an icon, the line to the next step, the title in Body/M Strong and the detail in Body/S.
 * Done is filled in accent, current and in progress are outlined in it, pending is quiet, attention asks
 * for an answer in the warning's color, and error is the danger's.
 */
type StepState = "done" | "current" | "in_progress" | "pending" | "attention" | "error";

const circleVariants = cva(
  "flex size-icon-lg shrink-0 items-center justify-center rounded-full type-badge-m [&>svg]:size-icon-sm",
  {
    variants: {
      state: {
        done: "bg-bg-accent text-icon-on-accent",
        current: "border-2 border-border-accent text-text-primary",
        in_progress: "border-2 border-border-accent text-icon-primary",
        pending: "border border-border-strong text-text-tertiary",
        attention: "bg-bg-warning text-icon-on-accent",
        error: "bg-bg-danger text-icon-on-danger",
      },
    },
  },
);

type StepProps = Omit<ComponentProps<"li">, "title"> & {
  /** Figma: Estado = Concluída · Atual · Em andamento · Pendente · Atenção · Erro. */
  state: StepState;
  /** Figma: Número. Shown when the step is current or pending. */
  number: number;
  title: ReactNode;
  detail: ReactNode;
  /** Figma: Mostrar ação. The button of the current step or of the error. */
  action?: ReactNode;
  /** Figma: Mostrar linha. Off on the last step. */
  showLine?: boolean;
};

function Step({
  state,
  number,
  title,
  detail,
  action,
  showLine = true,
  className,
  ...props
}: StepProps) {
  return (
    <li
      data-slot="step"
      data-state={state}
      aria-current={state === "current" ? "step" : undefined}
      className={cn("flex items-start gap-3", className)}
      {...props}
    >
      <span className="flex flex-col items-center gap-1 self-stretch" aria-hidden>
        <span className={circleVariants({ state })}>
          {state === "done" ? <Check /> : null}
          {state === "in_progress" ? <Clock /> : null}
          {state === "error" ? <X /> : null}
          {state === "attention" ? "!" : null}
          {state === "current" || state === "pending" ? number : null}
        </span>
        {showLine ? (
          <span
            className={cn(
              "w-(--stroke-indicator) min-h-px flex-1 rounded-full bg-border-subtle",
              state === "done" && "bg-bg-accent",
            )}
          />
        ) : null}
      </span>
      <span className={cn("flex min-w-0 flex-1 flex-col gap-0-5 pt-0-5", showLine && "pb-5")}>
        <span
          className={cn(
            "type-body-m-strong text-text-primary",
            state === "pending" && "text-text-secondary",
          )}
        >
          {title}
        </span>
        <span
          className={cn(
            "type-body-s text-text-secondary",
            state === "attention" && "text-text-warning",
            state === "error" && "text-text-danger",
          )}
        >
          {detail}
        </span>
      </span>
      {action === undefined ? null : <span className="shrink-0">{action}</span>}
    </li>
  );
}

function Steps({ className, ...props }: ComponentProps<"ol">) {
  return <ol data-slot="steps" className={cn("flex flex-col", className)} {...props} />;
}

export { Step, type StepProps, Steps, type StepState };
