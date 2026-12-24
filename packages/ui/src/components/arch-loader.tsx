import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

const archPath = "M6.9 40.4V20.6a16 16 0 0 1 32 0v19.8";

const sizes = {
  s: "size-icon-md",
  m: "size-icon-xl",
  /** On the plate of a QR Code, half of the code's width. */
  l: "size-1/2",
} as const;

type ArchLoaderProps = Omit<ComponentProps<"svg">, "children"> & {
  size?: keyof typeof sizes;
  /** What it stands on: the plate is always light, in any theme; a button lends its text color. */
  on?: keyof typeof tones;
};

const tones = {
  surface: { light: "text-icon-accent", track: "text-icon-primary" },
  plate: { light: "text-(--palette-brand-ameixa)", track: "text-(--palette-brand-tinta)" },
  button: { light: "text-current", track: "text-current" },
} as const;

/**
 * Figma: Arco (613:41), Tamanho S · M · L and Tom Sobre escuro · Sobre claro (`on`). How the Access waits:
 * the arch of the logo with a light running along it. Decorative: what is being waited for is said
 * in words beside it. Still with reduced motion.
 */
function ArchLoader({ size = "m", on = "surface", className, ...props }: ArchLoaderProps) {
  return (
    <svg
      data-slot="arch-loader"
      aria-hidden
      viewBox="0 0 46 48"
      fill="none"
      className={cn("shrink-0", tones[on].light, sizes[size], className)}
      {...props}
    >
      <path
        d={archPath}
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        className={cn("opacity-20", tones[on].track)}
      />
      <path
        d={archPath}
        pathLength={90}
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        className="arch-light"
      />
      <circle cx="22.9" cy="22.9" r="3.6" fill="currentColor" className="arch-dot" />
    </svg>
  );
}

export { ArchLoader, type ArchLoaderProps };
