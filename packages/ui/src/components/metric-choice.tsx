"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { type ComponentProps, type ReactNode, useRef } from "react";

import { useChosenPlace } from "@access/ui/components/choice-row";
import { cn } from "@access/ui/lib/utils";

type MetricChoiceProps = Omit<
  ComponentProps<typeof ToggleGroupPrimitive.Root>,
  "type" | "value" | "defaultValue" | "onValueChange"
> & {
  value: string;
  onValueChange: (value: string) => void;
};

/**
 * Figma: Número do gráfico (643:596), side by side in Números. The numbers above a chart are also
 * the choice of what it draws: the card (bg/subtle) is one piece that slides to the chosen one.
 * shadcn/ui Toggle Group; a choice is changed, never taken out.
 */
function MetricChoice({ value, onValueChange, className, children, ...props }: MetricChoiceProps) {
  const ref = useRef<HTMLDivElement>(null);
  const card = useChosenPlace(ref, value, children);
  return (
    <ToggleGroupPrimitive.Root
      ref={ref}
      type="single"
      data-slot="metric-choice"
      data-measured={card !== null || undefined}
      value={value}
      onValueChange={(next: string) => {
        if (next !== "") {
          onValueChange(next);
        }
      }}
      className={cn("group/metric-choice relative isolate flex md:gap-1", className)}
      {...props}
    >
      {card === null ? null : (
        <span
          aria-hidden
          data-slot="metric-choice-card"
          className="absolute inset-y-0 left-0 -z-10 rounded-lg bg-bg-subtle transition-all duration-(--duration-entrada) ease-entrada motion-reduce:transition-none"
          style={{ width: card.width, transform: `translateX(${card.left}px)` }}
        />
      )}
      {children}
    </ToggleGroupPrimitive.Root>
  );
}

type MetricChoiceItemProps = Omit<ComponentProps<typeof ToggleGroupPrimitive.Item>, "children"> & {
  /** Figma: Ícone, on the desktop. */
  icon: ReactNode;
  /** Figma: Nome. */
  label: ReactNode;
  /** Figma: Mostrar tendência. */
  trend?: ReactNode;
  /** Figma: Mostrar moeda. */
  currency?: ReactNode;
  /** Over the edge of the number, for a moment: what has just been added to it. */
  added?: ReactNode;
  /** Figma: Valor. */
  children: ReactNode;
};

/** Figma: Número do gráfico, Estado = Escolhido · Padrão. */
function MetricChoiceItem({
  icon,
  label,
  trend,
  currency,
  added,
  className,
  children,
  ...props
}: MetricChoiceItemProps) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="metric-choice-item"
      className={cn(
        "group/metric relative flex min-w-0 cursor-pointer flex-col items-start gap-0-5 rounded-lg px-2-5 pt-2-5 pb-3 text-left outline-none md:px-4",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
        "data-[state=on]:bg-bg-subtle group-data-measured/metric-choice:data-[state=on]:bg-transparent",
        className,
      )}
      {...props}
    >
      <span className="flex h-status-s w-full items-center justify-between gap-2 type-body-m text-text-secondary md:w-auto md:justify-start [&>svg]:hidden [&>svg]:size-icon-sm [&>svg]:shrink-0 [&>svg]:text-icon-primary md:[&>svg]:block">
        {icon}
        {label}
        {trend}
      </span>
      <span className="flex items-baseline gap-1-5 whitespace-nowrap">
        {currency === undefined ? null : (
          <span className="type-body-m text-text-tertiary md:type-heading-h4">{currency}</span>
        )}
        <span className="type-heading-h3 text-text-secondary tabular-nums transition-colors duration-(--duration-troca) group-hover/metric:text-text-primary group-data-[state=on]/metric:text-text-primary md:type-heading-h1">
          {children}
        </span>
      </span>
      {added}
    </ToggleGroupPrimitive.Item>
  );
}

export { MetricChoice, MetricChoiceItem, type MetricChoiceProps };
