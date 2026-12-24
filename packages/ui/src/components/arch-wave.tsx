"use client";

import { type ComponentProps, useId } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * The brand's arches opening once behind a confirmation (SPEC-014 M18): the payment received and
 * the ticket ready. It centers on its positioned parent and stays behind the page's content, inside
 * the nearest `isolate`, which clips what passes the screen. Nothing with reduced motion.
 */
function ArchWave({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const strokeId = useId();
  return (
    <svg
      data-slot="arch-wave"
      aria-hidden
      viewBox="0 0 600 760"
      fill="none"
      stroke={`url(#${strokeId})`}
      strokeWidth="2"
      className={cn(
        "arch-wave pointer-events-none absolute top-1/2 left-1/2 -z-10 w-focus-column max-w-none -translate-x-1/2 -translate-y-1/2 text-border-accent",
        className,
      )}
      {...props}
    >
      <defs>
        {/* The legs fade before they end. */}
        <linearGradient id={strokeId} gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="760">
          <stop offset="0.3" stopColor="currentColor" />
          <stop offset="0.9" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M60 760V300a240 240 0 0 1 480 0v460" />
      <path d="M130 760V310a170 170 0 0 1 340 0v450" className="opacity-60" />
    </svg>
  );
}

export { ArchWave };
