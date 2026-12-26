import { Minus, Plus } from "lucide-react";
import type { ComponentProps } from "react";

import { Button } from "@access/ui/components/button";
import { cn } from "@access/ui/lib/utils";

type NumberStepperProps = Omit<ComponentProps<"input">, "value" | "type" | "size"> & {
  /** As shown: "1.200". */
  value: string;
  decreaseLabel: string;
  increaseLabel: string;
  /** Down or up; how much is the screen's to say. */
  onStep: (direction: -1 | 1) => void;
};

/**
 * Figma: Lotação (674:448), the number in Display/L between less and more. It is typed as any other
 * number; its label and its error come from the screen.
 */
function NumberStepper({
  value,
  decreaseLabel,
  increaseLabel,
  onStep,
  className,
  ...props
}: NumberStepperProps) {
  return (
    <div data-slot="number-stepper" className={cn("flex items-center gap-4", className)}>
      <Button
        variant="secondary"
        size="icon-l"
        aria-label={decreaseLabel}
        onClick={() => onStep(-1)}
        className="[&_svg]:size-icon-md"
      >
        <Minus />
      </Button>
      <input
        inputMode="numeric"
        autoComplete="off"
        value={value}
        className="w-column-m border-b-2 border-border-strong pb-1 text-center type-display-l text-text-primary tabular-nums outline-none placeholder:text-text-tertiary focus:border-border-accent aria-invalid:border-border-danger"
        {...props}
      />
      <Button
        variant="secondary"
        size="icon-l"
        aria-label={increaseLabel}
        onClick={() => onStep(1)}
        className="[&_svg]:size-icon-md"
      >
        <Plus />
      </Button>
    </div>
  );
}

export { NumberStepper };
