"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: the "Janela ·" windows over the scrim (Identificação 148:1945, 148:2183; Entrar
 * 176:5744). From md: size/dialog wide, space/8 padding and space/6 gap, radius/xl, bg/surface,
 * border/subtle, Elevation/2, centered over bg/overlay. Below md the same dialog is a full screen
 * on bg/canvas (145:1422, 145:1506), and the screen brings its own top bar. Radix keeps the focus
 * inside, closes on Escape and returns the focus on close.
 */
function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({ className, ...props }: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-bg-overlay data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed inset-0 z-50 flex flex-col overflow-y-auto overscroll-contain bg-bg-canvas text-text-primary outline-none",
          "md:inset-8 md:m-auto md:h-fit md:max-h-full md:w-dialog md:gap-6 md:rounded-xl md:border md:border-border-subtle md:bg-bg-surface md:p-8 md:shadow-elevation-2",
          "data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/**
 * Figma: Janela · Filtros (635:6543), a glass window at the right end of the page's column, under
 * the header: size/filter-panel wide, as tall as it needs and never past the screen.
 */
function DialogGlassWindow({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-glass-window"
        className={cn(
          "glass page-end fixed top-20 z-50 flex max-h-3/4 w-filter-panel flex-col rounded-xl text-text-primary outline-none",
          "duration-(--duration-troca) ease-entrada data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-2 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-top-2",
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

/**
 * Figma: Evento · Publicando and No ar (683:18611, 683:18637). A window that is the whole screen, for a
 * scene that is over before anything else is done.
 */
function DialogScene({ className, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-scene"
        className={cn(
          "fixed inset-0 z-50 flex overflow-x-hidden overflow-y-auto overscroll-contain bg-bg-canvas text-text-primary outline-none",
          "data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

/** Figma: Cabeçalho, the title and its text, space/2 apart. */
function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="dialog-header" className={cn("flex flex-col gap-2", className)} {...props} />
  );
}

function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("type-heading-h2 text-text-primary", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("type-body-m text-text-secondary", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogGlassWindow,
  DialogHeader,
  DialogOverlay,
  DialogScene,
  DialogTitle,
  DialogTrigger,
};
