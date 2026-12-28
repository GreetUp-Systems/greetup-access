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
import { TicketCheck, TicketCheckLine } from "@access/ui/components/entry";
import { TitleInput } from "@access/ui/components/title-field";
import { DESKTOP_QUERY, useMediaQuery } from "@access/ui/hooks/use-media-query";
import { X } from "lucide-react";
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";

import { ApiError } from "../../../_lib/api/client";
import {
  type AdmittedTicket,
  checkIn,
  findEntryTicket,
  type FoundTicket,
} from "../../../_lib/api/entry";
import { formatClock } from "../../../_lib/format";
import { scanFailure, scanMessage, typedCode } from "../../../_lib/producer/scan";
import { useSession } from "../../../_lib/session";

const unreachable = "Não deu para conferir. Veja a internet e tente de novo.";

interface CodeWindowProps {
  eventId: string;
  open: boolean;
  onClose: () => void;
  onAdmitted: (admitted: AdmittedTicket) => void;
  onRefused: () => void;
  /** Over the reader, which is always dark. */
  dark?: boolean;
}

/**
 * Figma: Código · Digitar, Não encontrado, Conferir and Já entrou (715:30578 to 715:30942). For when the
 * camera cannot read: the code is typed, and because it proves nothing by itself, the producer checks
 * the holder's document with the person before letting them in, or the e-mail of the purchase when the
 * ticket has no holder (SPEC-009 C5).
 */
export function CodeWindow({ open, onClose, dark = false, ...step }: CodeWindowProps) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [title, setTitle] = useState(titles.type);
  const change = (next: boolean): void => (next ? undefined : onClose());
  const theme = dark ? { "data-theme": "dark" } : {};
  const content = <CodeSteps {...step} onClose={onClose} onTitle={setTitle} />;
  const description = "Confira um ingresso pelo código que está embaixo do QR Code.";

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent {...theme} className="md:gap-4 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="type-body-l-strong">{title}</DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-m" aria-label="Fechar" className="-mr-2">
                <X />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">{description}</DialogDescription>
          {content}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={change}>
      <DrawerContent {...theme} surface="solid">
        <DrawerHeader className="pr-2 pb-3">
          <DrawerTitle className="min-w-0 flex-1 type-body-l-strong">{title}</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <DrawerDescription className="sr-only">{description}</DrawerDescription>
        <div className="overflow-y-auto px-4 pb-6">{content}</div>
      </DrawerContent>
    </Drawer>
  );
}

const titles = {
  type: "Digitar código",
  check: "Confira com a pessoa",
  used: "Este ingresso já entrou",
};

function CodeSteps({
  eventId,
  onClose,
  onTitle,
  onAdmitted,
  onRefused,
}: Omit<CodeWindowProps, "open" | "dark"> & { onTitle: (title: string) => void }) {
  const { getToken } = useSession();
  const errorId = useId();
  const [digits, setDigits] = useState("");
  const [found, setFound] = useState<FoundTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attemptId = useRef("");

  const show = (ticket: FoundTicket | null): void => {
    setFound(ticket);
    setError(null);
    onTitle(titles[ticket === null ? "type" : ticket.checkedInAt === null ? "check" : "used"]);
    if (ticket !== null && ticket.checkedInAt !== null) {
      onRefused();
    }
  };

  const find = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    event.stopPropagation();
    if (digits === "") {
      setError("Digite o código do ingresso.");
      return;
    }
    const code = typedCode(digits);
    setBusy(true);
    try {
      const ticket = await findEntryTicket(await getToken(), eventId, code);
      attemptId.current = crypto.randomUUID();
      show(ticket);
    } catch (failure) {
      const missing = failure instanceof ApiError && failure.status === 404;
      setError(missing ? `Não há ingresso ${code} neste evento.` : refusal(failure));
    } finally {
      setBusy(false);
    }
  };

  const admit = async (ticket: FoundTicket): Promise<void> => {
    setBusy(true);
    try {
      // The same attempt on every try: a lost answer is not a second entry (C6).
      const result = await checkIn(await getToken(), eventId, {
        attemptId: attemptId.current,
        code: ticket.code,
      });
      if (result.result === "admitted") {
        onAdmitted(result);
        onClose();
      } else if (result.result === "already_used") {
        show({ ...ticket, checkedInAt: result.checkedInAt });
      } else {
        setError(scanMessage(result).description ?? unreachable);
      }
    } catch (failure) {
      setError(refusal(failure));
    } finally {
      setBusy(false);
    }
  };

  const message = (
    <p id={errorId} role="alert" className="type-body-s text-text-danger empty:hidden">
      {error}
    </p>
  );

  if (found === null) {
    return (
      <form noValidate className="flex flex-col gap-4" onSubmit={(event) => void find(event)}>
        <p className="type-body-m text-text-secondary">
          O código fica embaixo do QR Code, no ingresso.
        </p>
        <TitleInput
          autoFocus
          aria-label="Código do ingresso"
          aria-invalid={error !== null}
          aria-describedby={errorId}
          inputMode="numeric"
          autoComplete="off"
          placeholder="AX-0000"
          value={digits === "" ? "" : `AX-${digits}`}
          onChange={(event) => {
            setDigits(event.target.value.replace(/\D/g, "").slice(0, 9));
            setError(null);
          }}
        />
        {message}
        <Button type="submit" variant="inverse" size="l" className="w-full" loading={busy}>
          Conferir
        </Button>
      </form>
    );
  }

  const used = found.checkedInAt !== null;
  return (
    <div className="flex flex-col gap-4">
      <TicketCheck>
        {found.holderName === null ? null : (
          <TicketCheckLine label="Titular">{found.holderName}</TicketCheckLine>
        )}
        {found.holderDocumentMasked === null ? null : (
          <TicketCheckLine label="CPF" className="tabular-nums">
            {found.holderDocumentMasked}
          </TicketCheckLine>
        )}
        <TicketCheckLine label="Ingresso" className="type-mono-l">
          {found.code}
        </TicketCheckLine>
        <TicketCheckLine label="Tipo">{found.ticketType}</TicketCheckLine>
        {found.checkedInAt === null ? (
          <TicketCheckLine label={found.holderName === null ? "Comprado por" : "E-mail"}>
            {found.holderEmailMasked}
          </TicketCheckLine>
        ) : (
          <TicketCheckLine label="Entrou às" className="text-text-warning tabular-nums">
            {formatClock(found.checkedInAt)}
          </TicketCheckLine>
        )}
      </TicketCheck>
      {used ? null : (
        <p className="type-body-m text-text-secondary">
          {found.holderName === null
            ? "Peça o e-mail da compra. Se bater com este, pode liberar."
            : "Peça o documento. Se o nome bater com este, pode liberar."}
        </p>
      )}
      {message}
      <Actions>
        {used ? null : (
          <Button
            autoFocus
            variant="inverse"
            size="l"
            className="w-full"
            loading={busy}
            onClick={() => void admit(found)}
          >
            Liberar entrada
          </Button>
        )}
        <Button
          autoFocus={used}
          variant={used ? "inverse" : "ghost"}
          size="l"
          className="w-full"
          onClick={() => {
            setDigits("");
            show(null);
          }}
        >
          Digitar outro código
        </Button>
      </Actions>
    </div>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

/** The door may have closed meanwhile; anything else is the connection. */
function refusal(failure: unknown): string {
  const outcome = scanFailure(failure);
  return outcome.result === "closed" ? `${scanMessage(outcome).description}.` : unreachable;
}
