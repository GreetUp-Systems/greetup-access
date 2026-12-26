"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { type ComponentProps, useLayoutEffect, useRef } from "react";

import { Button } from "@access/ui/components/button";
import { motionAllowed } from "@access/ui/lib/motion";
import { cn } from "@access/ui/lib/utils";

const useBrowserLayoutEffect = typeof window === "undefined" ? () => undefined : useLayoutEffect;

type TimeStripProps = Omit<ComponentProps<"div">, "onChange"> & {
  /** "HH:MM", in order. */
  times: readonly string[];
  /** The chosen one; a time typed outside the list chooses none. */
  value: string;
  /** Where the strip rests when there is none chosen. */
  resting: string;
  onValueChange: (value: string) => void;
};

/**
 * Figma: Faixa de horários (674:402). The times of the day in a row that slides, with the chosen one in
 * the middle; from md, also by the arrows at its ends. shadcn/ui Toggle Group: one stop for the Tab, and
 * the arrows move between the times.
 */
function TimeStrip({
  times,
  value,
  resting,
  onValueChange,
  className,
  "aria-label": label,
  ...props
}: TimeStripProps) {
  const row = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const middle = times.includes(value) ? value : resting;

  useBrowserLayoutEffect(() => {
    const element = row.current;
    const time = element?.querySelector<HTMLElement>(`[data-time="${middle}"]`);
    if (!element || !time) {
      return;
    }
    element.scrollTo({
      left: time.offsetLeft - element.offsetLeft - (element.clientWidth - time.offsetWidth) / 2,
      behavior: placed.current && motionAllowed() ? "smooth" : "instant",
    });
    placed.current = true;
  }, [middle]);

  const slide = (direction: -1 | 1): void => {
    const element = row.current;
    element?.scrollBy({
      left: direction * element.clientWidth * 0.6,
      behavior: motionAllowed() ? "smooth" : "instant",
    });
  };

  return (
    <div
      data-slot="time-strip"
      className={cn("relative -mx-4 flex items-center gap-2 md:mx-0", className)}
      {...props}
    >
      <Button
        variant="ghost"
        size="icon-m"
        aria-label="Horários antes"
        className="hidden md:inline-flex"
        onClick={() => slide(-1)}
      >
        <ChevronLeft />
      </Button>
      <ToggleGroupPrimitive.Root
        ref={row}
        type="single"
        aria-label={label}
        value={value}
        // A time is changed, never taken out here.
        onValueChange={(next) => (next === "" ? undefined : onValueChange(next))}
        className="time-strip min-w-0 flex-1"
      >
        {times.map((time) => (
          <ToggleGroupPrimitive.Item
            key={time}
            value={time}
            data-time={time}
            className="flex h-control-md shrink-0 cursor-pointer items-center rounded-full px-4 type-body-m text-text-secondary tabular-nums transition-colors duration-(--duration-troca) outline-none hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-accent focus-visible:outline-solid data-[state=on]:bg-bg-inverse data-[state=on]:type-body-m-strong data-[state=on]:text-text-inverse"
          >
            {time}
          </ToggleGroupPrimitive.Item>
        ))}
      </ToggleGroupPrimitive.Root>
      <Button
        variant="ghost"
        size="icon-m"
        aria-label="Horários depois"
        className="hidden md:inline-flex"
        onClick={() => slide(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

export { TimeStrip };
