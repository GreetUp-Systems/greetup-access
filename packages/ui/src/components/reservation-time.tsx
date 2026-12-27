import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

type ReservationTimeProps = Omit<ComponentProps<"span">, "children"> & {
  /** What is left of the reservation, in seconds. */
  seconds: number;
  /** The whole reservation, in seconds: the ring starts full. */
  total: number;
};

/** Figma: Tempo da reserva (722:46): how long the order's tickets are still held. */
function ReservationTime({ seconds, total, className, ...props }: ReservationTimeProps) {
  const left = Math.max(0, Math.min(total, Math.floor(seconds)));
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <span
      role="timer"
      aria-label="Tempo da reserva"
      data-slot="reservation-time"
      className={cn(
        "inline-flex h-control-sm shrink-0 items-center gap-2 rounded-full border border-border-subtle bg-bg-surface pr-3 pl-2 type-body-m-strong text-text-primary tabular-nums",
        className,
      )}
      {...props}
    >
      <svg aria-hidden viewBox="0 0 20 20" className="reservation-ring size-icon-md">
        <circle cx="10" cy="10" r="8.6" />
        {left === 0 ? null : (
          <circle
            cx="10"
            cy="10"
            r="8.6"
            pathLength="100"
            strokeDasharray={`${(left / total) * 100} 100`}
          />
        )}
      </svg>
      {text}
    </span>
  );
}

export { ReservationTime };
