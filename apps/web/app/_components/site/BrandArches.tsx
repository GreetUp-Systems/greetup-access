import { useId } from "react";

// The brand's arches, one inside the other, drawn by the scroll (showcase.css).
const arches = [
  { path: "M40 520V300a270 270 0 0 1 540 0v220", className: "arch-draw" },
  { path: "M120 520V306a190 190 0 0 1 380 0v214", className: "arch-draw opacity-60" },
  { path: "M200 520V312a110 110 0 0 1 220 0v208", className: "arch-draw opacity-30" },
];

export function BrandArches({ className }: { className?: string }) {
  const strokeId = useId();
  return (
    <svg
      aria-hidden
      viewBox="0 0 620 520"
      fill="none"
      stroke={`url(#${strokeId})`}
      strokeWidth="2"
      className={className}
    >
      <defs>
        <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
          <stop style={{ stopColor: "var(--palette-brand-lilas)" }} />
          <stop offset="0.5" style={{ stopColor: "var(--palette-brand-magenta)" }} />
          <stop offset="1" style={{ stopColor: "var(--palette-brand-ameixa)" }} stopOpacity="0" />
        </linearGradient>
      </defs>
      {arches.map(({ path, className }) => (
        <path key={path} d={path} pathLength={1} className={className} />
      ))}
    </svg>
  );
}
