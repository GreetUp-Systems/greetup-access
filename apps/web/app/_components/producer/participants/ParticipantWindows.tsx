"use client";

import { Alert, AlertDescription } from "@access/ui/components/alert";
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
import { Check, Clock, Copy, Download, FileSpreadsheet, X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import {
  exportParticipants,
  type Participant,
  type Participants,
} from "../../../_lib/api/participants";
import { useCopy } from "../../../_lib/copy";
import { formatClock } from "../../../_lib/format";
import {
  exportColumns,
  exportSummary,
  hasEntries,
  missingLabels,
  type ParticipantsChoice,
  participantsFilter,
  purchaseMoment,
} from "../../../_lib/producer/participants";
import { useSession } from "../../../_lib/session";

/** Figma: Janela on the desktop and Folha on the phone (747:33785, 747:34681). */
function ListWindow({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const cameFrom = useRef<Element | null>(null);
  const change = (next: boolean): void => (next ? undefined : onClose());
  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          className="md:gap-5 md:p-6"
          // Without a trigger of its own, the window has to know where to give the focus back.
          onOpenAutoFocus={() => {
            cameFrom.current = document.activeElement;
          }}
          onCloseAutoFocus={() => {
            if (cameFrom.current instanceof HTMLElement) {
              cameFrom.current.focus();
            }
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <DialogTitle className="type-heading-h3 wrap-anywhere">{title}</DialogTitle>
              <DialogDescription className="type-body-m text-text-secondary">
                {description}
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-m" aria-label="Fechar" className="-mt-2 -mr-2">
                <X />
              </Button>
            </DialogClose>
          </div>
          {children}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={change}>
      <DrawerContent surface="solid">
        <DrawerHeader className="items-start pr-2 pb-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DrawerTitle className="type-heading-h3 wrap-anywhere">{title}</DrawerTitle>
            <DrawerDescription className="type-body-m text-text-secondary">
              {description}
            </DrawerDescription>
          </div>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <div className="flex flex-col gap-5 overflow-y-auto px-4 pb-6">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}

function CopyButton({ value, what }: { value: string; what: string }) {
  const { state, copy } = useCopy();
  return (
    <>
      <Button
        variant="ghost"
        size="icon-m"
        className="-mr-3"
        aria-label={`Copiar ${what}`}
        onClick={() => copy(value)}
      >
        {state === "copied" ? <Check className="text-icon-success" /> : <Copy />}
      </Button>
      <span role="status" className="sr-only">
        {state === "copied" ? "Copiado" : state === "failed" ? "Não deu para copiar" : ""}
      </span>
    </>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-control-lg items-center gap-3 border-t border-border-subtle first:border-t-0">
      <dt className="w-16 shrink-0 type-body-m text-text-secondary">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center justify-between gap-2 type-body-m-strong text-text-primary tabular-nums">
        {children}
      </dd>
    </div>
  );
}

/** Figma: Detalhe (747:33785, 747:34681): one person, with what is worth copying. */
export function ParticipantWindow({
  participant,
  door,
  open,
  onClose,
}: {
  participant: Participant;
  door: Participants["door"];
  open: boolean;
  onClose: () => void;
}) {
  const { holderName, email, documentMasked, ticketType, code, purchasedAt, checkedInAt } =
    participant;
  const entered = checkedInAt !== null;
  return (
    <ListWindow
      open={open}
      onClose={onClose}
      title={holderName ?? "Sem titular"}
      description={
        holderName === null ? "Vendido antes de pedirmos o titular" : "Titular do ingresso"
      }
    >
      {hasEntries(door) ? (
        <p
          className={cn(
            "flex items-center gap-2 rounded-md px-4 py-3 type-body-m-strong",
            entered ? "bg-bg-success-subtle text-text-success" : "bg-bg-subtle text-text-secondary",
          )}
        >
          {entered ? (
            <Check aria-hidden className="size-icon-sm" />
          ) : (
            <Clock aria-hidden className="size-icon-sm" />
          )}
          {entered
            ? `Entrou às ${formatClock(checkedInAt)}`
            : door === "closed"
              ? missingLabels(door).one
              : "Ainda não entrou"}
        </p>
      ) : null}
      <dl className="flex flex-col">
        <Line label={holderName === null ? "Compra de" : "E-mail"}>
          <span className="min-w-0 wrap-anywhere">{email}</span>
          <CopyButton value={email} what="e-mail" />
        </Line>
        {documentMasked === null ? null : <Line label="CPF">{documentMasked}</Line>}
        <Line label="Ingresso">{ticketType}</Line>
        <Line label="Código">
          {code === null ? (
            "Sendo emitido"
          ) : (
            <>
              {code}
              <CopyButton value={code} what="código" />
            </>
          )}
        </Line>
        <Line label="Compra">{purchaseMoment(purchasedAt)}</Line>
      </dl>
    </ListWindow>
  );
}

/** Saves the file with the name of the event, as a link the person touched would. */
function save(file: Blob, filename: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // The browser reads it after this turn.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Figma: Exportar lista (747:34086, 747:34881): what goes in the file, before it leaves (P5). */
export function ExportWindow({
  event,
  choice,
  view,
  open,
  onClose,
  onSaved,
}: {
  event: { id: string; slug: string };
  choice: ParticipantsChoice;
  view: Participants;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { getToken } = useSession();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const summary = exportSummary(choice, view);
  const filename = `participantes-${event.slug}.csv`;
  // The CPF is asked of everyone in the event, or of no one.
  const withDocument = view.items.some(({ documentMasked }) => documentMasked !== null);

  const download = async (): Promise<void> => {
    setState("busy");
    try {
      const file = await exportParticipants(
        await getToken(),
        event.id,
        participantsFilter(choice, view.door),
      );
      save(file, filename);
      setState("idle");
      onSaved();
    } catch {
      setState("failed");
    }
  };

  return (
    <ListWindow open={open} onClose={onClose} title="Exportar lista" description={summary.text}>
      <div className="flex items-center gap-4 rounded-lg bg-bg-subtle p-4">
        <span
          aria-hidden
          className="flex size-thumbnail-s shrink-0 items-center justify-center rounded-md bg-bg-accent-subtle text-icon-accent"
        >
          <FileSpreadsheet className="size-icon-lg" />
        </span>
        <span className="flex min-w-0 flex-col gap-0-5">
          <span className="type-body-m-strong wrap-anywhere text-text-primary">{filename}</span>
          <span className="type-body-s text-text-secondary">
            Abre no Excel e no Google Planilhas
          </span>
        </span>
      </div>
      <p className="type-body-m text-pretty text-text-secondary">
        Colunas: {exportColumns(withDocument)}
      </p>
      <p className="type-body-m text-pretty text-text-secondary">
        O arquivo contém dados pessoais. Use somente para este evento e guarde em local seguro.
      </p>
      {state === "failed" ? (
        <Alert tone="danger">
          <AlertDescription>
            Não conseguimos gerar o arquivo. Confira a internet e tente de novo.
          </AlertDescription>
        </Alert>
      ) : null}
      <Button
        variant="inverse"
        size="l"
        className="w-full"
        iconLeft={<Download />}
        loading={state === "busy"}
        disabled={summary.count === 0}
        onClick={() => void download()}
      >
        Baixar arquivo
      </Button>
    </ListWindow>
  );
}
