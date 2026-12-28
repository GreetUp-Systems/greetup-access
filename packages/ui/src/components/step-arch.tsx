import { type ComponentProps, type CSSProperties, type ReactNode, useId } from "react";

import type { StepState } from "@access/ui/components/step";
import { cn } from "@access/ui/lib/utils";

const arch = "M12 116V65a53 53 0 0 1 106 0v51";
/** The arch's own length, so that the pieces and the gaps are in its units. */
const length = 268.5;
/** Between two pieces, their round caps included. */
const gap = 17;
/** How much of its piece the running light takes. */
const light = 10;

type StepArchProps = Omit<ComponentProps<"div">, "children"> & {
  /** The state of each step, in order: the Etapas list beside it says the same. */
  states: readonly StepState[];
  /** What is counted: "etapas prontas". */
  caption: string;
  /** The count under the arch; without it, the arch alone (the words come under it). */
  showCount?: boolean;
  /** What stands under the arch instead of the count: the Pix of a withdrawal (736:240). */
  children?: ReactNode;
};

/**
 * Figma: Arco das etapas. The brand's arch in as many pieces as there are steps (receiving.css): a done
 * piece lights up, the current one breathes, a light runs along the one on its way, and the one that
 * asks for an answer or went wrong takes its color. Whole, it says so with a check. Name it with aria-label.
 */
function StepArch({
  states,
  caption,
  showCount = true,
  className,
  children,
  ...props
}: StepArchProps) {
  const strokeId = useId();
  const total = states.length;
  const done = states.filter((state) => state === "done").length;
  const piece = (length - gap * (total - 1)) / total;
  const start = (index: number): number => index * (piece + gap);
  const drawn = (index: number) => ({
    d: arch,
    pathLength: length,
    strokeDasharray: `${piece} ${length * 2}`,
    strokeDashoffset: -start(index),
  });

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} de ${total} ${caption}`}
      data-slot="step-arch"
      className={cn("step-arch relative shrink-0", className)}
      {...props}
    >
      <svg aria-hidden viewBox="0 0 130 122" className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient
            id={strokeId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="12"
            x2="0"
            y2="116"
          >
            <stop style={{ stopColor: "var(--color-chart-arch-start)" }} />
            <stop offset="0.5" style={{ stopColor: "var(--color-chart-arch-middle)" }} />
            <stop offset="1" style={{ stopColor: "var(--color-chart-arch-end)" }} />
          </linearGradient>
        </defs>
        {states.map((state, index) => (
          <g key={index}>
            <path {...drawn(index)} data-piece="track" />
            {state === "pending" ? null : state === "in_progress" ? (
              <path
                {...drawn(index)}
                data-piece="in_progress"
                strokeDasharray={`${light} ${length * 2}`}
                style={
                  {
                    "--from": -start(index),
                    "--to": -(start(index) + piece - light),
                  } as CSSProperties
                }
              />
            ) : (
              <path
                // A piece that changes is drawn again.
                key={state}
                {...drawn(index)}
                data-piece={state}
                stroke={state === "done" ? `url(#${strokeId})` : undefined}
                style={{ "--piece": index } as CSSProperties}
              />
            )}
          </g>
        ))}
      </svg>
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 flex flex-col items-center text-text-primary"
      >
        {done === total ? (
          <svg viewBox="0 0 24 24" data-piece="check" className="mb-2 size-16">
            <path d="M20 6 9 17l-5-5" pathLength={1} />
          </svg>
        ) : children !== undefined ? (
          children
        ) : showCount ? (
          <>
            <span className="type-heading-h2 whitespace-nowrap tabular-nums">
              {done} de {total}
            </span>
            <span className="type-body-s text-text-secondary">{caption}</span>
          </>
        ) : null}
      </span>
    </div>
  );
}

export { StepArch, type StepArchProps };
