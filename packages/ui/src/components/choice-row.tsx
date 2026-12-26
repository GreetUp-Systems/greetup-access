"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { cn } from "@access/ui/lib/utils";

const isServer = typeof window === "undefined";
const useBrowserLayoutEffect = isServer ? () => undefined : useLayoutEffect;

/**
 * Where the chosen option of a row is, for the piece that slides under it; null before the page can
 * measure it. `row` holds the options, marked data-slot="…-item" and data-state="on".
 */
export function useChosenPlace(
  row: RefObject<HTMLDivElement | null>,
  value: string,
  children: ReactNode,
): { left: number; width: number } | null {
  const [place, setPlace] = useState<{ left: number; width: number } | null>(null);

  useBrowserLayoutEffect(() => {
    const element = row.current;
    if (element === null) {
      return;
    }
    const measure = (): void => {
      const chosen = element.querySelector<HTMLElement>('[data-state="on"]');
      setPlace((current) => {
        if (chosen === null || chosen.offsetWidth === 0) {
          return null;
        }
        const next = { left: chosen.offsetLeft, width: chosen.offsetWidth };
        return current?.left === next.left && current.width === next.width ? current : next;
      });
    };
    measure();
    // The fonts arriving, an option coming or going, the window: anything that moves the options.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const option of element.querySelectorAll('[data-slot$="-item"]')) {
      observer.observe(option);
    }
    return () => observer.disconnect();
  }, [row, value, children]);

  return place;
}

type ChoiceRowProps = Omit<
  ComponentProps<typeof ToggleGroupPrimitive.Root>,
  "type" | "value" | "defaultValue" | "onValueChange"
> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Figma: Datas (44 high) is M; Período (643:597, 36 high) is S. */
  size?: "s" | "m";
};

/**
 * Figma: Datas (635:5383). One choice among a few, in a capsule: the cream pill (bg/inverse) is one
 * piece that slides to the chosen option. Before the page can measure it, the option itself is
 * cream. shadcn/ui Toggle Group; a choice is changed, never taken out.
 */
function ChoiceRow({
  value,
  onValueChange,
  size = "m",
  className,
  children,
  ...props
}: ChoiceRowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pill = useChosenPlace(ref, value, children);

  return (
    <ToggleGroupPrimitive.Root
      ref={ref}
      type="single"
      data-slot="choice-row"
      data-size={size}
      data-measured={pill !== null || undefined}
      value={value}
      onValueChange={(next: string) => {
        if (next !== "") {
          onValueChange(next);
        }
      }}
      className={cn(
        "group/choice-row relative isolate flex w-max rounded-full border border-border-subtle bg-bg-surface p-1",
        className,
      )}
      {...props}
    >
      {pill === null ? null : (
        <span
          aria-hidden
          data-slot="choice-row-pill"
          className="absolute inset-y-1 left-0 -z-10 rounded-full bg-bg-inverse transition-all duration-(--duration-entrada) ease-entrada motion-reduce:transition-none"
          style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
        />
      )}
      {children}
    </ToggleGroupPrimitive.Root>
  );
}

function ChoiceRowItem({ className, ...props }: ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="choice-row-item"
      className={cn(
        "flex h-control-md shrink-0 cursor-pointer items-center justify-center rounded-full px-4 type-body-m whitespace-nowrap text-text-secondary outline-none",
        "hover:text-text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent",
        "data-[state=on]:bg-bg-inverse data-[state=on]:type-body-m-strong data-[state=on]:text-text-inverse group-data-measured/choice-row:data-[state=on]:bg-transparent",
        "disabled:pointer-events-none disabled:text-text-tertiary disabled:opacity-60",
        "group-data-[size=s]/choice-row:h-control-sm",
        className,
      )}
      {...props}
    />
  );
}

export { ChoiceRow, ChoiceRowItem, type ChoiceRowProps };
