"use client";

import type { ComponentProps } from "react";
import { Drawer as DrawerPrimitive } from "vaul";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: "Folha ·" sheets (Escolha do ingresso, 139:928). A glass sheet from the bottom over the
 * scrim (bg/overlay): radius/xl at the top, Glass/Superfície, and the grabber (size/grabber-*,
 * text/tertiary) centered in a 24 strip. shadcn/ui Drawer (vaul): drag to close, focus trapped.
 */
function Drawer(props: ComponentProps<typeof DrawerPrimitive.Root>) {
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />;
}

function DrawerTrigger(props: ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerClose(props: ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-bg-overlay data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className,
      )}
      {...props}
    />
  );
}

function DrawerContent({
  className,
  children,
  surface = "glass",
  floating = false,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Content> & {
  /** Solid for the sheets of a task (Folha · Tipo de ingresso, Publicar), on bg/surface. */
  surface?: "glass" | "solid";
  /**
   * Loose over the page, space/4 from the edges and without the grabber: the bar that grows into it
   * is the same piece (Folha · Escolha do ingresso, 139:957; motion.css).
   */
  floating?: boolean;
}) {
  return (
    <DrawerPrimitive.Portal>
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        data-floating={floating || undefined}
        className={cn(
          "fixed z-50 flex flex-col text-text-primary outline-none",
          floating ? "inset-x-4 bottom-4 rounded-xl" : "inset-x-0 bottom-0 max-h-dvh rounded-t-xl",
          surface === "glass" ? "glass" : "bg-bg-surface",
          className,
        )}
        {...props}
      >
        {floating ? null : (
          <div className="flex h-6 shrink-0 items-center justify-center" aria-hidden>
            <div className="h-grabber-height w-grabber-width rounded-full bg-text-tertiary" />
          </div>
        )}
        {children}
      </DrawerPrimitive.Content>
    </DrawerPrimitive.Portal>
  );
}

/** Figma: Cabeçalho, the title (Heading/H3) and the close button, 48 tall. */
function DrawerHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn("flex items-center justify-between gap-2 px-4", className)}
      {...props}
    />
  );
}

function DrawerTitle({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("type-heading-h3 text-text-primary", className)}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("type-body-m text-text-secondary", className)}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerOverlay,
  DrawerTitle,
  DrawerTrigger,
};
