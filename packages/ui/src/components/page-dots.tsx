import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Ponto de paginação (480:10), a row of them space/1-5 apart: the current one size/dot-active
 * wide in text/primary, the others size/dot in text/tertiary. Decorative: the words beside it say
 * which one is in view ("Ingresso 1 de 3"). Nothing for a single page.
 */
function PageDots({
  count,
  current,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  count: number;
  /** The one in view, from 0. */
  current: number;
}) {
  if (count <= 1) {
    return null;
  }
  return (
    <div
      aria-hidden
      data-slot="page-dots"
      className={cn("flex items-center justify-center gap-1-5", className)}
      {...props}
    >
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          data-current={index === current || undefined}
          className={cn(
            "h-dot rounded-full transition-all duration-(--duration-entrada) ease-entrada motion-reduce:transition-none",
            index === current ? "w-dot-active bg-text-primary" : "w-dot bg-text-tertiary",
          )}
        />
      ))}
    </div>
  );
}

export { PageDots };
