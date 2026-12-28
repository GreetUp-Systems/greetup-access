"use client";

import { ArchProgress } from "@access/ui/components/arch-progress";
import { Button } from "@access/ui/components/button";
import { Dialog, DialogClose, DialogTitle } from "@access/ui/components/dialog";
import { DialogDoor, type DoorOrigin } from "@access/ui/components/dialog-door";
import { ScanHint, ScanResult, scanTone, Viewfinder } from "@access/ui/components/scanner";
import { cn } from "@access/ui/lib/utils";
import { CameraOff, ChevronLeft, Flashlight, Keyboard } from "lucide-react";
import { useRef, useState } from "react";

import { type EventWithDoor, enteredPercent } from "../../../_lib/producer/entry";
import { leavesAlone, NEXT_TICKET_MS, scanMessage } from "../../../_lib/producer/scan";
import { useWakeLock } from "../../../_lib/use-wake-lock";
import { CodeWindow } from "./CodeWindow";
import { EnteredCount, LastEntries } from "./EntryNumbers";
import { type Camera, useCamera } from "./useCamera";
import type { DoorEntry } from "./useEntry";
import type { useReadingFeedback } from "./useReadingFeedback";
import { useScanner } from "./useScanner";

interface ReaderProps {
  open: boolean;
  event: EventWithDoor;
  door: DoorEntry;
  feedback: ReturnType<typeof useReadingFeedback>;
  /** The button it grows from. */
  from: DoorOrigin | null;
  onClose: () => void;
}

/**
 * Figma: Entrada · Leitor (715:29719 to 715:30473; desktop 716:29835, 716:29898): the camera in the
 * whole screen, always dark, over the door it came from. On the desktop, who went in stays beside it.
 */
export function Reader({ open, onClose, from, ...props }: ReaderProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogDoor
        from={from}
        data-theme="dark"
        aria-describedby={undefined}
        className="overflow-hidden"
      >
        <ReaderContent {...props} onClose={onClose} />
      </DialogDoor>
    </Dialog>
  );
}

function ReaderContent({ event, door, feedback, onClose }: Omit<ReaderProps, "open" | "from">) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [typing, setTyping] = useState(false);
  const camera = useCamera(videoRef);
  useWakeLock(true);
  const { scan, next, retry, show } = useScanner({
    eventId: event.id,
    videoRef,
    reading: camera.state === "ready" && !typing,
    onOutcome: (outcome) => feedback.play(outcome.result === "admitted" ? "good" : "bad"),
    onAdmitted: door.admit,
  });

  const outcome = scan.step === "result" ? scan.outcome : null;
  const message = outcome === null ? null : scanMessage(outcome);
  const withoutCamera = camera.state === "blocked" || camera.state === "missing";

  return (
    <div className="absolute inset-0 flex">
      <div className="reader-stage relative isolate min-w-0 flex-1 overflow-hidden">
        {/* The camera's picture; everything it shows is said by the result. */}
        <video
          ref={videoRef}
          aria-hidden
          muted
          playsInline
          className={cn(
            "absolute inset-0 -z-20 size-full object-cover",
            camera.state === "ready" ? "opacity-100" : "opacity-0",
          )}
        />
        <span aria-hidden className="reader-shade absolute inset-0 -z-10" />
        <header className="reader-top flex items-center gap-3 p-4 md:p-6">
          <DialogClose asChild>
            <Button variant="glass" size="icon-glass" aria-label="Voltar">
              <ChevronLeft />
            </Button>
          </DialogClose>
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogTitle className="truncate type-body-l-strong">{event.name}</DialogTitle>
            <EnteredCount entry={door.entry} className="type-body-m text-text-secondary" />
          </div>
          {camera.torch === null ? null : (
            <Button
              variant="glass"
              size="icon-glass"
              aria-label="Lanterna"
              aria-pressed={camera.torch.on}
              className={cn(camera.torch.on && "text-icon-accent")}
              onClick={camera.torch.toggle}
            >
              <Flashlight />
            </Button>
          )}
        </header>

        <div className="reader-view flex items-center justify-center p-4">
          {withoutCamera && message === null ? (
            <CameraNotice camera={camera} />
          ) : (
            <Viewfinder
              state={
                outcome === null
                  ? scan.step === "checking"
                    ? "checking"
                    : "waiting"
                  : scanTone(outcome.result)
              }
            />
          )}
        </div>

        <div className="reader-sheet flex flex-col items-center justify-end gap-3 p-4 md:pb-8">
          {outcome !== null && message !== null ? (
            <ScanResult
              key={`${outcome.result}:${message.ticket?.code ?? ""}`}
              result={outcome.result}
              {...message}
              leavesInMs={leavesAlone(outcome) ? NEXT_TICKET_MS : undefined}
              onAction={
                outcome.result === "offline" ? retry : outcome.result === "closed" ? onClose : next
              }
            />
          ) : (
            <>
              {withoutCamera ? null : (
                <ScanHint>
                  {scan.step === "checking"
                    ? "Conferindo"
                    : camera.state === "ready"
                      ? "Aponte para o QR Code"
                      : "Abrindo a câmera"}
                </ScanHint>
              )}
              <Button
                variant="ghost"
                iconLeft={<Keyboard aria-hidden />}
                disabled={scan.step === "checking"}
                onClick={() => setTyping(true)}
              >
                Digitar código
              </Button>
            </>
          )}
        </div>

        <p role="status" aria-live="assertive" className="sr-only">
          {message === null
            ? ""
            : [
                message.title,
                message.holderName,
                message.description,
                message.instruction,
                message.note,
              ]
                .filter(Boolean)
                .join(". ")}
        </p>
      </div>

      <aside
        aria-label="Agora na porta"
        className="reader-aside w-scanner-aside shrink-0 flex-col gap-6 overflow-y-auto bg-bg-surface p-6"
      >
        {door.entry === null ? null : (
          <>
            <ArchProgress
              value={enteredPercent(door.entry)}
              size="l"
              reading={door.entry.entered}
              caption={`de ${door.entry.sold} entraram`}
              aria-label="Entraram"
              className="mx-auto"
            />
            <LastEntries entry={door.entry} arrived={door.arrived} limit={9} />
          </>
        )}
      </aside>

      <CodeWindow
        dark
        eventId={event.id}
        open={typing}
        onClose={() => setTyping(false)}
        onAdmitted={show}
        onRefused={() => feedback.play("bad")}
      />
    </div>
  );
}

/** Figma: Câmera bloqueada and Sem câmera (715:30473, 717:29781). */
function CameraNotice({ camera }: { camera: Camera }) {
  const blocked = camera.state === "blocked";
  return (
    <div role="alert" className="flex max-w-section-aside flex-col items-center gap-3 text-center">
      <span
        aria-hidden
        className="glass relative flex size-control-md items-center justify-center rounded-full text-icon-primary [&_svg]:size-icon-glass"
      >
        <CameraOff />
      </span>
      <h2 className="type-heading-h3 text-text-primary">
        {blocked ? "Libere a câmera" : "Sem câmera por aqui"}
      </h2>
      <p className="type-body-m text-balance text-text-secondary">
        {blocked
          ? "O navegador bloqueou a câmera deste site. Libere nas permissões do endereço e volte aqui."
          : "Abra esta tela num celular, ou digite o código que está embaixo do QR Code."}
      </p>
      <Button variant="inverse" onClick={camera.retry}>
        Tentar de novo
      </Button>
    </div>
  );
}
