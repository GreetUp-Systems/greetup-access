"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, CSSProperties } from "react";

import { cn } from "@access/ui/lib/utils";

/** Where on the screen the piece that was touched is, in the viewport's pixels. */
export type DoorOrigin = Pick<DOMRect, "top" | "right" | "bottom" | "left">;

function insets(from: DoorOrigin | null): CSSProperties {
  // Not known: from the middle of the screen.
  const sides =
    from === null || typeof window === "undefined"
      ? ["50%", "50%", "50%", "50%"]
      : [from.top, window.innerWidth - from.right, window.innerHeight - from.bottom, from.left].map(
          (side) => `${side}px`,
        );
  return {
    "--from-top": sides[0],
    "--from-right": sides[1],
    "--from-bottom": sides[2],
    "--from-left": sides[3],
  } as CSSProperties;
}

/**
 * Figma: Na entrada (663:6749, 663:6769). The content of a <Dialog> that takes the whole screen,
 * always on the light theme, for a reader to see the code on it. It grows from what was touched and
 * goes back to it (tickets.css). Radix keeps the focus inside and closes on Escape.
 */
function DialogDoor({
  from,
  className,
  style,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { from: DoorOrigin | null }) {
  return (
    <DialogPrimitive.Portal>
      {/* Radix keeps the page under it from scrolling only with an overlay. */}
      <DialogPrimitive.Overlay className="fixed inset-0 z-50" />
      <DialogPrimitive.Content
        data-slot="dialog-door"
        data-theme="light"
        className={cn(
          "door fixed inset-0 z-50 flex flex-col bg-bg-canvas text-text-primary outline-none",
          className,
        )}
        style={{ ...insets(from), ...style }}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

export { DialogDoor };
