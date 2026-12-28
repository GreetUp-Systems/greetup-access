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
import { FieldError } from "@access/ui/components/field";
import { DESKTOP_QUERY, useMediaQuery } from "@access/ui/hooks/use-media-query";
import { X } from "lucide-react";
import { type FormEvent, useState } from "react";

import type { HolderField } from "../../_lib/api/purchases";
import { changeTicketHolder, type TicketView } from "../../_lib/api/tickets";
import {
  changeHolderFailure,
  emptyHolder,
  type HolderErrors,
  holderProblems,
  tidyName,
  toHolder,
} from "../../_lib/holders";
import { maskCpf } from "../../_lib/producer/masks";
import { ticketCode } from "../../_lib/site/tickets";
import { useSession } from "../../_lib/session";
import { type HolderFocus, HolderInputs } from "../holders/HolderInputs";
import { useMyTickets } from "./MyTickets";

const title = "Trocar titular";

interface ChangeHolderProps {
  ticket: TicketView;
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
  /** Where the focus goes once it closed: the first field took it before the window could keep it. */
  returnFocus: () => void;
}

/**
 * Figma: Trocar titular (724:4244, 726:34923): the ticket goes to someone else, for free, until the
 * entry, with a new QR code (SPEC-019 T8). A sheet on the phone, a window on the desktop.
 */
export function ChangeHolder({ open, onClose, returnFocus, ...form }: ChangeHolderProps) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const change = (next: boolean): void => (next ? undefined : onClose());
  const code = form.ticket.code === null ? "" : ` ${ticketCode(form.ticket)}`;
  const description = `O ingresso${code} passa a valer para outra pessoa, com um QR Code novo. É grátis, até a entrada.`;
  const content = <ChangeForm {...form} onClose={onClose} />;
  const onCloseAutoFocus = (closing: Event): void => {
    closing.preventDefault();
    returnFocus();
  };

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="md:gap-4 md:p-6" onCloseAutoFocus={onCloseAutoFocus}>
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="type-heading-h4">{title}</DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-m" aria-label="Fechar" className="-mr-2">
                <X />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription className="type-body-m">{description}</DialogDescription>
          {content}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={change}>
      <DrawerContent surface="solid" onCloseAutoFocus={onCloseAutoFocus}>
        <DrawerHeader className="pr-2 pb-3">
          <DrawerTitle className="min-w-0 flex-1 type-heading-h4">{title}</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <div className="flex min-h-0 flex-col gap-4 overflow-x-hidden overflow-y-auto px-4 pb-6">
          <DrawerDescription className="type-body-m">{description}</DrawerDescription>
          {content}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function ChangeForm({
  ticket,
  onClose,
  onChanged,
}: Omit<ChangeHolderProps, "open" | "returnFocus">) {
  const { getToken } = useSession();
  const { keepTicket, readTickets } = useMyTickets();
  const { requiresHolderDocument } = ticket.event;
  const [draft, setDraft] = useState(emptyHolder);
  const [errors, setErrors] = useState<HolderErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [focus, setFocus] = useState<HolderFocus>({ target: "first", turn: 0 });
  const [busy, setBusy] = useState(false);

  const refuse = (found: HolderErrors): void => {
    setErrors(found);
    const [wrong] = Object.keys(found) as HolderField[];
    setFocus(({ turn }) => ({ target: wrong ?? "first", turn: turn + 1 }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (busy) {
      return;
    }
    setFailure(null);
    const found = holderProblems(draft, requiresHolderDocument);
    if (Object.keys(found).length > 0) {
      refuse(found);
      return;
    }
    setBusy(true);
    try {
      const holder = toHolder(draft, requiresHolderDocument);
      keepTicket(await changeTicketHolder(await getToken(), ticket.id, holder));
      onChanged();
      onClose();
    } catch (error) {
      const why = changeHolderFailure(error);
      if (why.kind === "invalid") {
        refuse(why.errors);
      } else if (why.kind === "used") {
        setFailure("Este ingresso já entrou no evento. O titular não pode mais mudar.");
        readTickets([ticket.id], true);
      } else {
        setFailure("Não deu para trocar. Confira a internet e tente de novo.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <HolderInputs
        name="change"
        draft={draft}
        errors={errors}
        requiresDocument={requiresHolderDocument}
        focus={focus}
        onChange={(field, value) => {
          setDraft((current) => ({
            ...current,
            [field]: field === "document" ? maskCpf(value) : value,
          }));
          setErrors((current) => {
            const rest = { ...current };
            delete rest[field];
            return rest;
          });
        }}
        onLeave={(field) => {
          if ((field === "firstName" || field === "lastName") && draft[field].trim() !== "") {
            const tidied = tidyName(draft[field], field === "firstName" ? "first" : "last");
            setDraft((current) => ({ ...current, [field]: tidied }));
          }
        }}
      />
      {failure === null ? null : <FieldError>{failure}</FieldError>}
      <Button type="submit" variant="inverse" size="l" className="w-full" loading={busy}>
        {title}
      </Button>
    </form>
  );
}
