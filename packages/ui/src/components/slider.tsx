"use client";

import { Slider as SliderPrimitive } from "radix-ui";
import { type ComponentProps, type ReactNode, useId } from "react";

import { cn } from "@access/ui/lib/utils";

type SliderProps = Omit<
  ComponentProps<typeof SliderPrimitive.Root>,
  "value" | "defaultValue" | "onValueChange" | "orientation"
> & {
  label: ReactNode;
  value: number;
  onValueChange: (value: number) => void;
  /** The value as it is read: "R$ 120". */
  valueText: string;
};

/**
 * Figma: Controle deslizante (in the Simulação, 743:6888). One value on a line, with its name and what it
 * is worth over it; the whole height of the line takes the finger.
 */
function Slider({ label, value, onValueChange, valueText, className, ...props }: SliderProps) {
  const labelId = useId();
  return (
    <div data-slot="slider" className={cn("flex flex-col", className)}>
      <div className="flex justify-between gap-3 type-body-l text-text-primary">
        <span id={labelId}>{label}</span>
        <span aria-hidden className="type-body-l-strong tabular-nums">
          {valueText}
        </span>
      </div>
      <SliderPrimitive.Root
        value={[value]}
        onValueChange={([next]) => {
          if (next !== undefined) {
            onValueChange(next);
          }
        }}
        className="relative flex h-control-md cursor-pointer touch-none items-center select-none"
        {...props}
      >
        <SliderPrimitive.Track className="relative h-1-5 grow overflow-hidden rounded-full bg-border-subtle">
          <SliderPrimitive.Range className="absolute h-full bg-bg-accent" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-labelledby={labelId}
          aria-valuetext={valueText}
          className="block size-6 rounded-full bg-bg-inverse shadow-elevation-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
        />
      </SliderPrimitive.Root>
    </div>
  );
}

export { Slider, type SliderProps };
