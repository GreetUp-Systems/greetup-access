import type { ComponentProps, ReactNode } from "react";

import { cn } from "@access/ui/lib/utils";

type AnswerFormat = "tile" | "row" | "pill";

type AnswerOptionProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  /** Figma: Formato = Bloco (an icon over the text) · Linha · Pílula. */
  format: AnswerFormat;
  label: string;
  /** Bloco: what it is, over the text. */
  icon?: ReactNode;
  /** Linha: at its end, decorative. */
  trailing?: ReactNode;
};

const formats: Record<AnswerFormat, string> = {
  tile: "min-h-24 flex-col justify-center gap-2 rounded-lg px-1 py-3 text-center md:px-3",
  row: "min-h-control-lg gap-3 rounded-lg px-4 py-3 md:py-4",
  pill: "min-h-control-md rounded-full px-4",
};

/**
 * Figma: Opção de resposta (702:34), Formato = Bloco · Linha · Pílula, Estado = Padrão · Selecionada. One answer
 * among the ones in sight, a radio whose label is the whole piece: the arrows move between them, and
 * the ring of the focus is around the piece.
 */
function AnswerOption({ format, label, icon, trailing, className, ...props }: AnswerOptionProps) {
  return (
    <label
      data-slot="answer-option"
      data-format={format}
      className={cn(
        "flex cursor-pointer items-center border border-border-strong type-body-m text-text-secondary transition-colors duration-(--duration-troca) select-none hover:bg-bg-subtle active:opacity-70",
        "[&_svg]:size-icon-md [&_svg]:shrink-0 [&_svg]:text-icon-secondary",
        "has-checked:border-border-accent has-checked:bg-glass-tint-accent has-checked:type-body-m-strong has-checked:text-text-primary has-checked:inset-ring has-checked:inset-ring-border-accent has-checked:[&_svg]:text-icon-accent",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-accent has-focus-visible:outline-solid",
        formats[format],
        className,
      )}
    >
      <input type="radio" className="sr-only" {...props} />
      {icon}
      <span className={cn(format === "row" && "min-w-0 flex-1")}>{label}</span>
      {trailing}
    </label>
  );
}

/** Figma: Tamanho, one to three bars: how much a range is beside the others. Decorative. */
function LevelBars({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span aria-hidden className="flex items-end gap-1">
      {(["h-3", "h-5", "h-status-m"] as const).map((height, index) => (
        <span
          key={height}
          className={cn(
            "w-1-5 rounded-full",
            height,
            index < level ? "bg-bg-accent" : "bg-border-subtle",
          )}
        />
      ))}
    </span>
  );
}

export { AnswerOption, type AnswerFormat, LevelBars };
