"use client";

import { useId } from "react";

import { cn } from "@access/ui/lib/utils";

// Figma: Largura = Desktop (560 × 360) · Celular (296 × 312).
const drawings = [
  {
    viewBox: "0 0 560 360",
    className: "hidden md:block",
    paths: [
      "M1 380V283a279 279 0 0 1 558 0v97",
      "M82 380V283a198 198 0 0 1 396 0v97",
      "M164 380V283a116 116 0 0 1 232 0v97",
    ],
  },
  {
    viewBox: "0 0 296 312",
    className: "md:hidden",
    paths: [
      "M1 332V149a147 147 0 0 1 294 0v183",
      "M44 332V149a104 104 0 0 1 208 0v183",
      "M86 332V149a62 62 0 0 1 124 0v183",
    ],
  },
] as const;

const strengths = ["", "opacity-60", "opacity-30"] as const;

/**
 * Figma: Arcos da primeira venda (650:12553). The brand's arches open behind an invitation, faded
 * where the words are; they draw themselves once. Decorative: it stands at the
 * bottom of its positioned parent.
 */
function OpenArches({ className }: { className?: string }) {
  const id = useId();
  return drawings.map(({ viewBox, className: width, paths }, index) => (
    <svg
      key={viewBox}
      aria-hidden
      data-slot="open-arches"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMax"
      fill="none"
      strokeWidth="2"
      stroke={`url(#${id}-${index})`}
      className={cn("open-arches pointer-events-none absolute inset-0 size-full", width, className)}
    >
      <defs>
        <linearGradient
          id={`${id}-${index}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="0"
          y2="360"
        >
          <stop style={{ stopColor: "var(--color-chart-arch-start)" }} />
          <stop offset="0.5" style={{ stopColor: "var(--color-chart-arch-middle)" }} />
          <stop offset="1" style={{ stopColor: "var(--color-chart-arch-end)" }} />
        </linearGradient>
      </defs>
      {paths.map((path, arch) => (
        <path key={path} d={path} pathLength={1} className={strengths[arch]} />
      ))}
    </svg>
  ));
}

export { OpenArches };
