import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

type CategoryOptionProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  icon: ReactNode;
  label: string;
};

/**
 * Figma: Opção de categoria (673:127), Formato = Linha (desktop) · Bloco (phone), Estado = Padrão ·
 * Selecionada. One category among the nine, a radio whose label is the whole piece: the arrows move
 * between them, and the ring of the focus is around the piece.
 */
function CategoryOption({ icon, label, className, ...props }: CategoryOptionProps) {
  return (
    <label
      data-slot="category-option"
      className={cn(
        "flex h-bar cursor-pointer flex-col items-center justify-center gap-1-5 rounded-lg border border-border-strong px-1 type-body-m text-text-secondary transition-colors duration-(--duration-troca) select-none hover:bg-bg-subtle active:opacity-70 md:h-control-md md:flex-row md:gap-2 md:rounded-full md:pr-5 md:pl-4",
        "[&_svg]:size-icon-md [&_svg]:shrink-0 [&_svg]:text-icon-secondary",
        "has-checked:border-border-accent has-checked:bg-glass-tint-accent has-checked:type-body-m-strong has-checked:text-text-primary has-checked:inset-ring has-checked:inset-ring-border-accent has-checked:[&_svg]:text-icon-accent",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-accent has-focus-visible:outline-solid",
        className,
      )}
    >
      <input type="radio" className="sr-only" {...props} />
      {icon}
      {label}
    </label>
  );
}

export { CategoryOption };
