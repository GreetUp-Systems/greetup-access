import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Sugestões, the list under a search field (the city of an event, 588:12166): bg/surface,
 * border/subtle, Elevation/2, radius/lg and space/1 around the options. A WAI-ARIA listbox: the
 * field keeps the focus and points at the active option (aria-activedescendant).
 */
function OptionList({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      role="listbox"
      data-slot="option-list"
      className={cn(
        "flex flex-col rounded-lg border border-border-subtle bg-bg-surface p-1 shadow-elevation-2",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Figma: Opção (354:83), Tamanho M (36) and L (44), with Ícone, Contagem and Marca: Body/M in one
 * line, radius/sm; the active option (by the keyboard or the pointer) on bg/subtle, or on the glass
 * lens inside a glass panel (L). The pointer picks it without taking the field's focus.
 */
function Option({
  active = false,
  size = "m",
  icon,
  count,
  chosen = false,
  className,
  children,
  onMouseDown,
  ...props
}: ComponentProps<"li"> & {
  active?: boolean;
  size?: "m" | "l";
  /** Figma: Ícone, a Lucide icon of 16. */
  icon?: ReactNode;
  /** Figma: Contagem. */
  count?: number | undefined;
  /** Figma: Estado = Selecionada, with the mark: the value the field has now. */
  chosen?: boolean;
}) {
  return (
    <li
      role="option"
      data-slot="option"
      data-active={active || undefined}
      aria-selected={active}
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-sm px-2 type-body-m text-text-primary",
        size === "m"
          ? "h-control-sm hover:bg-bg-subtle data-active:bg-bg-subtle"
          : "h-control-md hover:bg-glass-lens data-active:bg-glass-lens",
        chosen && "type-body-m-strong",
        "[&>svg]:size-icon-sm [&>svg]:shrink-0",
        className,
      )}
      onMouseDown={(event) => {
        // The field keeps the focus, so the list does not close before the click.
        event.preventDefault();
        onMouseDown?.(event);
      }}
      {...props}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count === undefined ? null : (
        <span className="type-body-m text-text-tertiary">{count.toLocaleString("pt-BR")}</span>
      )}
      {chosen ? <Check aria-label="Escolhida" className="text-icon-accent" /> : null}
    </li>
  );
}

export { Option, OptionList };
