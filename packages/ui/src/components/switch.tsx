"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import { type ComponentProps, type ReactNode, useId } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Interruptor (722:7), Estado = Desligado · Ligado · Desabilitado. The knob slides in the track;
 * it reads the state of the switch around it (group/switch). The knob is the brand's cream on both themes.
 */
function SwitchTrack() {
  return (
    <span
      aria-hidden
      data-slot="switch-track"
      className="flex h-status-m w-12 shrink-0 items-center rounded-full bg-border-strong p-1 transition-colors duration-(--duration-troca) group-disabled/switch:opacity-50 group-data-[state=checked]/switch:bg-bg-accent"
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-icon-md rounded-full bg-(--palette-brand-creme) transition-transform duration-(--duration-entrada) ease-mola data-[state=checked]:translate-x-5 motion-reduce:transition-none"
      />
    </span>
  );
}

const row =
  "flex w-full items-center gap-3 rounded-lg bg-bg-subtle px-4 py-3 text-left text-text-primary";

function OptionWords({
  label,
  description,
  labelId,
  descriptionId,
}: {
  label: ReactNode;
  description: ReactNode;
  labelId?: string;
  descriptionId?: string;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span id={labelId} className="type-body-m-strong">
        {label}
      </span>
      <span id={descriptionId} className="type-body-s text-text-secondary">
        {description}
      </span>
    </span>
  );
}

type SwitchOptionProps = Omit<ComponentProps<typeof SwitchPrimitive.Root>, "children"> & {
  label: ReactNode;
  /** What it changes. */
  description: ReactNode;
};

/**
 * Figma: Opção com interruptor (722:19), Tipo = Interruptor. A yes or no that applies as it is touched:
 * the whole row is the switch. shadcn/ui Switch.
 */
function SwitchOption({ label, description, className, ...props }: SwitchOptionProps) {
  const id = useId();
  return (
    <SwitchPrimitive.Root
      data-slot="switch-option"
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-description`}
      className={cn(
        row,
        "group/switch cursor-pointer outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-border-accent",
        "disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    >
      <OptionWords
        label={label}
        description={description}
        labelId={`${id}-label`}
        descriptionId={`${id}-description`}
      />
      <SwitchTrack />
    </SwitchPrimitive.Root>
  );
}

/** Figma: Opção com interruptor, Tipo = Fixa: beside the others, one that is always on. */
function FixedOption({
  label,
  description,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & { label: ReactNode; description: ReactNode }) {
  return (
    <div data-slot="fixed-option" className={cn(row, className)} {...props}>
      <OptionWords label={label} description={description} />
      <span className="shrink-0 type-body-m-strong text-text-tertiary">Sempre</span>
    </div>
  );
}

export { FixedOption, SwitchOption, type SwitchOptionProps };
