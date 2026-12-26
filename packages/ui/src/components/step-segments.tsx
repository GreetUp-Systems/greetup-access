import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

type StepSegmentsProps = Omit<ComponentProps<"nav">, "children" | "onSelect"> & {
  /** What each part asks, in order. */
  steps: readonly string[];
  /** 1-based. */
  current: number;
  /** Whether the part can be gone back to (or forward to, once the draft exists). */
  reachable: (step: number) => boolean;
  onSelect: (step: number) => void;
};

/**
 * Figma: Progresso da criação (673:75), Pergunta = 1 a 6. Where the producer is among the questions:
 * the ones before are full, the one on the screen is halfway, and each one is the way back to it.
 */
function StepSegments({
  steps,
  current,
  reachable,
  onSelect,
  className,
  ...props
}: StepSegmentsProps) {
  return (
    <nav
      data-slot="step-segments"
      aria-label={`Pergunta ${current} de ${steps.length}`}
      className={cn("flex", className)}
      {...props}
    >
      <ol className="flex flex-1 gap-1-5">
        {steps.map((name, index) => {
          const step = index + 1;
          const here = step === current;
          return (
            <li key={name} className="flex-1">
              <button
                type="button"
                aria-label={`Pergunta ${step}: ${name}`}
                aria-current={here ? "step" : undefined}
                disabled={here || !reachable(step)}
                className="group/segment flex h-control-md w-full cursor-pointer items-center rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-border-accent focus-visible:outline-solid disabled:cursor-default"
                onClick={() => onSelect(step)}
              >
                <span className="h-grabber-height w-full overflow-hidden rounded-full bg-border-subtle">
                  <span
                    className={cn(
                      "block h-full rounded-full bg-bg-accent transition-all duration-(--duration-entrada) ease-entrada",
                      step < current ? "w-full" : here ? "w-1/2" : "w-0",
                    )}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export { StepSegments };
