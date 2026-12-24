import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Chip de filtro (314:153), Estado = Padrão · Hover · Selecionado, with Ícone and Contagem:
 * an option of the Filtros that turns on and off (aria-pressed). A size/control-sm capsule in
 * Body/M Strong inside a 44 touch target; selected on bg/inverse; without events, disabled.
 */
function FilterChip({
  selected = false,
  icon,
  count,
  className,
  children,
  ...props
}: ComponentProps<"button"> & {
  selected?: boolean;
  /** Figma: Ícone, a Lucide icon of 16. */
  icon?: ReactNode;
  /** Figma: Contagem, the events the option brings. */
  count?: number | undefined;
}) {
  return (
    <button
      type="button"
      data-slot="filter-chip"
      aria-pressed={selected}
      className={cn(
        "relative flex h-control-sm shrink-0 cursor-pointer items-center gap-1-5 rounded-full border border-glass-rim bg-glass-lens px-3 type-body-m-strong whitespace-nowrap text-text-primary outline-none",
        // The touch target, space/1 above and below the capsule.
        "before:absolute before:inset-x-0 before:-inset-y-1",
        "hover:border-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent active:opacity-70",
        "aria-pressed:border-transparent aria-pressed:bg-bg-inverse aria-pressed:text-text-inverse",
        "disabled:pointer-events-none disabled:opacity-45",
        "[&>svg]:size-icon-sm [&>svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
      {count === undefined ? null : <span className="type-body-m opacity-70">{count}</span>}
    </button>
  );
}

export { FilterChip };
