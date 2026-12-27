"use client";

import { type ComponentProps, type ReactNode, useId } from "react";

import { cn } from "@access/ui/lib/utils";

const path = "M13 122V71a58 58 0 0 1 116 0v51";

const sizes = {
  // In a bar, beside its words: only the arch.
  s: { width: "w-avatar-m", value: "", caption: "" },
  m: { width: "w-arch-m", value: "type-heading-h2", caption: "type-body-s" },
  // On the phone, beside a title, there is room for half of it.
  l: {
    width: "w-arch-s md:w-arch-l",
    value: "type-heading-h4 md:type-heading-h1",
    caption: "type-body-s",
  },
  // Alone on its card: what the screen is about.
  xl: {
    width: "w-arch-l md:w-arch-2xl",
    value: "type-heading-h1 md:type-display-xl",
    caption: "type-body-s md:type-body-l",
  },
} as const;

type ArchProgressProps = Omit<ComponentProps<"div">, "children"> & {
  /** 0 to 100. */
  value: number;
  /**
   * Figma: Tamanho = M · G · GG (M is size/arch-m; G, size/arch-l, and size/arch-s on the phone; GG,
   * size/arch-2xl, and G on the phone). S is the one of Barra do evento (678:479), without a reading.
   */
  size?: keyof typeof sizes;
  /** Figma: Valor. The number inside the arch: "40%", "2 de 5". */
  reading?: ReactNode;
  /** Figma: Rótulo. What it counts: "vendido", "etapas". */
  caption?: ReactNode;
};

/**
 * Figma: Arco de progresso (642:412). The brand's arch as a gauge: it fills from the left foot, over
 * its track, as `value` grows. Name it with aria-label.
 */
function ArchProgress({
  value,
  size = "m",
  reading,
  caption,
  className,
  ...props
}: ArchProgressProps) {
  const strokeId = useId();
  const filled = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(filled)}
      data-slot="arch-progress"
      className={cn("relative shrink-0", sizes[size].width, className)}
      {...props}
    >
      <svg aria-hidden viewBox="0 0 142 133" fill="none" className="block h-auto w-full">
        <defs>
          <linearGradient
            id={strokeId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="13"
            x2="0"
            y2="122"
          >
            <stop style={{ stopColor: "var(--color-chart-arch-start)" }} />
            <stop offset="0.5" style={{ stopColor: "var(--color-chart-arch-middle)" }} />
            <stop offset="1" style={{ stopColor: "var(--color-chart-arch-end)" }} />
          </linearGradient>
        </defs>
        <g strokeWidth={size === "s" ? 16 : 12} strokeLinecap="round">
          <path d={path} className="stroke-border-subtle" />
          <path
            data-slot="arch-progress-value"
            d={path}
            pathLength={100}
            stroke={`url(#${strokeId})`}
            // Nothing sold is nothing drawn: a round cap would leave a dot.
            className={cn("arch-fill", filled === 0 && "opacity-0")}
            strokeDasharray={`${filled} 200`}
          />
        </g>
      </svg>
      {size === "s" ? null : (
        <span className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span
            className={cn("whitespace-nowrap text-text-primary tabular-nums", sizes[size].value)}
          >
            {reading}
          </span>
          <span className={cn("text-text-secondary", sizes[size].caption)}>{caption}</span>
        </span>
      )}
    </div>
  );
}

export { ArchProgress, type ArchProgressProps };
