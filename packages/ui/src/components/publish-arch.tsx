import { type ReactNode, useId } from "react";

import { cn } from "@access/ui/lib/utils";

const path = "M12 116V65a53 53 0 0 1 106 0v51";

/**
 * Figma: Evento · Publicando and No ar (683:18611, 683:18637). The brand's arch behind the event's
 * poster: a light runs along it while the publication goes, and then it closes around the poster
 * (create-event.css). The scene around it says whether it is live, with `data-live`.
 */
function PublishArch({ className, children }: { className?: string; children: ReactNode }) {
  const strokeId = useId();
  return (
    <div data-slot="publish-arch" className={cn("relative", className)}>
      <svg aria-hidden viewBox="0 0 130 122" className="publish-arch">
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
        <path d={path} className="stroke-border-subtle" />
        <path
          data-slot="publish-arch-light"
          d={path}
          pathLength={100}
          stroke={`url(#${strokeId})`}
        />
      </svg>
      <div className="publish-poster relative">{children}</div>
    </div>
  );
}

export { PublishArch };
