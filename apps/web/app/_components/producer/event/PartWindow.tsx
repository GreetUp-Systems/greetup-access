"use client";

import { Button } from "@access/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@access/ui/components/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@access/ui/components/drawer";
import { DESKTOP_QUERY, useMediaQuery } from "@access/ui/hooks/use-media-query";
import { cn } from "@access/ui/lib/utils";
import { X } from "lucide-react";
import type { FormEvent, ReactNode } from "react";

interface PartWindowProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Read with the title by a screen reader; on the screen only where the window is a question. */
  description: string;
  descriptionShown?: boolean;
  action: string;
  saving?: boolean;
  disabled?: boolean;
  onSubmit: () => void;
  /** Beside the action on the desktop; the phone closes above. None where there is nothing to undo. */
  cancel?: string | undefined;
  /** The window of the calendar is wider. */
  wide?: boolean;
  children?: ReactNode;
}

/**
 * Figma: Janela and Folha (683:18008, 683:19349): what is done over the event's page and over the
 * questions, in a window on the desktop and in a sheet on the phone, with one action (SPEC-015 C8).
 */
export function PartWindow({
  open,
  onClose,
  title,
  description,
  descriptionShown = false,
  action,
  saving = false,
  disabled = false,
  onSubmit,
  cancel,
  wide = false,
  children,
}: PartWindowProps) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  // It opens in a portal, and React carries its submit to the question's form around it.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    onSubmit();
  };
  const change = (next: boolean): void => (next ? undefined : onClose());
  const said = descriptionShown ? "type-body-l" : "sr-only";

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className={cn("md:gap-0 md:p-6", wide && "md:w-focus-column")}>
          <form noValidate className="flex flex-col gap-5" onSubmit={submit}>
            <div className="flex items-center justify-between gap-3">
              <DialogTitle className="type-heading-h3">{title}</DialogTitle>
              <DialogClose asChild>
                <Button variant="ghost" size="icon-m" aria-label="Fechar" className="-mr-2">
                  <X />
                </Button>
              </DialogClose>
            </div>
            <DialogDescription className={said}>{description}</DialogDescription>
            {children}
            <div className="flex justify-end gap-2">
              {cancel === undefined ? null : (
                <Button variant="ghost" onClick={onClose}>
                  {cancel}
                </Button>
              )}
              <Button type="submit" variant="inverse" loading={saving} disabled={disabled}>
                {action}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={change}>
      <DrawerContent surface="solid">
        <DrawerHeader className="pr-2 pb-3">
          <DrawerTitle className="min-w-0 flex-1">{title}</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <form noValidate className="flex min-h-0 flex-col" onSubmit={submit}>
          <div className="flex min-h-0 flex-col gap-5 overflow-x-hidden overflow-y-auto px-4 pb-5">
            <DrawerDescription className={said}>{description}</DrawerDescription>
            {children}
          </div>
          <div className="px-4 pb-6">
            <Button
              type="submit"
              variant="inverse"
              size="l"
              className="w-full"
              loading={saving}
              disabled={disabled}
            >
              {action}
            </Button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
