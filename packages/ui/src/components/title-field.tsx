"use client";

import { type ComponentProps, useLayoutEffect, useRef } from "react";

import { cn } from "@access/ui/lib/utils";

/** The line of a big answer: border/accent in focus, border/danger with an error. */
const lineClassName =
  "border-b-2 border-border-strong text-text-primary outline-none placeholder:text-text-tertiary focus:border-border-accent aria-invalid:border-border-danger";

const useBrowserLayoutEffect = typeof window === "undefined" ? () => undefined : useLayoutEffect;

/**
 * Figma: Nome do evento (673:98). A title written in the size it will have, Heading/H2 on a line and
 * without a box; it grows with the text, and Enter sends the form instead of breaking the line. The
 * line is border/accent in focus and border/danger with an error. Its label and its error come from
 * the screen.
 */
function TitleField({
  className,
  value,
  onKeyDown,
  ref,
  ...props
}: Omit<ComponentProps<"textarea">, "value"> & { value: string }) {
  const own = useRef<HTMLTextAreaElement | null>(null);

  // `field-sizing` does this alone where the browser has it.
  useBrowserLayoutEffect(() => {
    const element = own.current;
    if (element === null || CSS.supports("field-sizing", "content")) {
      return;
    }
    element.style.height = "0";
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      data-slot="title-field"
      rows={1}
      value={value}
      ref={(element) => {
        own.current = element;
        if (typeof ref === "function") {
          ref(element);
        } else if (ref !== null && ref !== undefined) {
          ref.current = element;
        }
      }}
      className={cn("title-field pt-1-5 pb-3 type-heading-h2", lineClassName, className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Enter" && !event.defaultPrevented && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }
      }}
      {...props}
    />
  );
}

/**
 * Figma: Resposta em destaque (702:43). A short answer that is the whole question (the phone, the CEP), in
 * Heading/H2 (H1 on the desktop) on a line and without a box. Its label and its error come from the
 * screen.
 */
function TitleInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="title-input"
      className={cn(
        "w-full min-w-0 bg-transparent pt-1 pb-3 type-heading-h2 tabular-nums md:type-heading-h1",
        lineClassName,
        className,
      )}
      {...props}
    />
  );
}

export { TitleField, TitleInput };
