"use client";

import { Search, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@access/ui/components/button";
import { DialogOverlay } from "@access/ui/components/dialog";
import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Busca aberta (635:7103 on the desktop, 635:7558 on the phone). The search pill opened: on
 * the desktop a glass window at the top of the page (size/search-panel, radius/xl); on the phone,
 * the whole screen on bg/canvas. The field on top, 64 high, and the results below it. Radix Dialog.
 */
function SearchPanel(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="search-panel" {...props} />;
}

function SearchPanelContent({
  title,
  field,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, "title"> & {
  /** What the window is, for who does not see it. */
  title: string;
  /** The `<input>`, on `searchPanelInput`. */
  field: ReactNode;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay className="hidden md:block" />
      <DialogPrimitive.Content
        data-slot="search-panel-content"
        aria-describedby={undefined}
        className={cn(
          "fixed inset-0 z-50 flex flex-col bg-bg-canvas text-text-primary outline-none",
          "md:inset-x-0 md:top-4 md:bottom-auto md:mx-auto md:max-h-3/4 md:w-search-panel md:rounded-xl md:glass",
          className,
        )}
        {...props}
      >
        <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-glass-rim pr-2-5 pl-5">
          <Search aria-hidden className="size-icon-md shrink-0 text-icon-secondary" />
          {field}
          <DialogPrimitive.Close asChild>
            <Button variant="glass-bare" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DialogPrimitive.Close>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-3">
          {children}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

const searchPanelInput =
  "h-full min-w-0 flex-1 bg-transparent type-body-l text-text-primary outline-none placeholder:text-text-tertiary";

/** Figma: a line of the results: a picture (or an icon on its lens), the text and the detail. */
function SearchPanelItem({
  active = false,
  media,
  title,
  detail,
  aside,
  className,
  onMouseDown,
  ...props
}: Omit<ComponentProps<"li">, "title" | "children"> & {
  active?: boolean;
  media: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <li
      role="option"
      aria-selected={active}
      data-slot="search-panel-item"
      data-active={active || undefined}
      className={cn(
        "flex cursor-pointer items-center gap-4 px-5 py-2 hover:bg-glass-lens data-active:bg-glass-lens",
        className,
      )}
      onMouseDown={(event) => {
        // The field keeps the focus and the keyboard.
        event.preventDefault();
        onMouseDown?.(event);
      }}
      {...props}
    >
      {media}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate type-body-l-strong text-text-primary">{title}</span>
        {detail === undefined ? null : (
          <span className="truncate type-body-s text-text-secondary">{detail}</span>
        )}
      </span>
      {aside === undefined ? null : (
        <span className="shrink-0 type-body-m text-text-tertiary [&_svg]:size-icon-md [&_svg]:text-icon-secondary">
          {aside}
        </span>
      )}
    </li>
  );
}

/** The icon of a line without a picture. */
function SearchPanelIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-avatar-m shrink-0 items-center justify-center rounded-full bg-glass-lens [&>svg]:size-icon-md"
    >
      {children}
    </span>
  );
}

export { SearchPanel, SearchPanelContent, SearchPanelIcon, searchPanelInput, SearchPanelItem };
