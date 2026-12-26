"use client";

import { Camera, Check, FileText, Upload } from "lucide-react";
import {
  type ChangeEvent,
  type ComponentProps,
  type CSSProperties,
  type DragEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { Button } from "@access/ui/components/button";
import { FieldError } from "@access/ui/components/field";
import { cn } from "@access/ui/lib/utils";

type DocumentFieldState = "empty" | "uploading" | "sent" | "error";

type DocumentFieldProps = Omit<ComponentProps<"div">, "onChange" | "onDragOver" | "onDrop"> & {
  /** Figma: Estado = Vazio · Enviando · Enviado · Erro. */
  state: DocumentFieldState;
  /** Figma: Formato = Documento · Selfie · Comprovante. */
  shape?: "document" | "selfie" | "proof";
  /** Lower, when the question has other fields. */
  compact?: boolean;
  /** Vazio, in Documento: where things are on this side. */
  guide?: "front" | "back";
  /** What the file is: "Frente da CNH". */
  label: string;
  /** The formats it takes, over the button. */
  formats?: string;
  /** The photo, read from the device; null for a PDF, which the browser does not draw here. */
  previewUrl?: string | null;
  fileName?: string | null;
  /** Enviando: 0 to 100. */
  progress?: number;
  /** Erro: under the frame. */
  error?: string | null;
  /** The picker's types (the input's `accept`); a dropped file skips it, so the caller checks it. */
  accept: string;
  /** A file chosen in the picker or dropped on the frame. */
  onFileSelect: (file: File) => void;
  /** On the button, for the screen to focus it when the file is missing. */
  buttonId?: string;
};

/** The front has the photo and the lines beside it; the back, the lines and the code. */
function Guide({ side }: { side: "front" | "back" }) {
  return (
    <svg aria-hidden viewBox="0 0 320 202" className="document-guide">
      {side === "front" ? (
        <>
          <rect data-fill="" x="24" y="46" width="78" height="100" rx="8" />
          <circle cx="63" cy="84" r="17" />
          <path d="M36 134c4-20 50-20 54 0M122 56h110M122 80h150M122 104h90M122 128h130M24 22h120" />
        </>
      ) : (
        <>
          <path d="M24 34h272M24 58h200M24 82h240M24 106h160" />
          <rect data-fill="" x="222" y="112" width="70" height="62" rx="6" />
        </>
      )}
    </svg>
  );
}

/**
 * Figma: Envio de documento (703:179), Formato = Documento · Selfie · Comprovante, Estado = Vazio · Enviando ·
 * Enviado · Erro (registration.css). A file of the verification in the shape of what it is: the picture
 * rises with what has been sent, and then has its check and "Trocar". The input is hidden: the button is
 * the control, and a file can be dropped on the frame. The state is announced as it changes.
 */
function DocumentField({
  state,
  shape = "document",
  compact = false,
  guide,
  label,
  formats,
  previewUrl = null,
  fileName = null,
  progress = 0,
  error = null,
  accept,
  onFileSelect,
  buttonId,
  className,
  ...props
}: DocumentFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const takesFiles = state !== "uploading";
  const percent = Math.round(Math.min(100, Math.max(0, progress)));
  const has = state === "uploading" || state === "sent";
  const photo = has && previewUrl !== null && !unreadable;
  const centered = shape === "selfie";

  useEffect(() => setUnreadable(false), [previewUrl]);

  const choose = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    // Cleared, so choosing the same file again (after an error) is a new choice.
    event.target.value = "";
    if (file !== undefined) {
      onFileSelect(file);
    }
  };

  const dragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (takesFiles && event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setOver(true);
    }
  };

  const drop = (event: DragEvent<HTMLDivElement>): void => {
    setOver(false);
    if (!takesFiles) {
      return;
    }
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file !== undefined) {
      onFileSelect(file);
    }
  };

  const pick = (): void => inputRef.current?.click();

  return (
    <div data-slot="document-field" className={cn("flex flex-col gap-2", className)} {...props}>
      <div
        data-state={state}
        data-shape={shape}
        data-compact={compact || undefined}
        data-over={over || undefined}
        style={{ "--sent": `${percent}%` } as CSSProperties}
        className="document-frame"
        onDragOver={dragOver}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        {has ? (
          <>
            {photo ? (
              <img
                src={previewUrl}
                alt={label}
                draggable={false}
                className={cn(
                  "size-full object-cover",
                  shape === "proof" && "object-top",
                  state === "uploading" ? "cover-rising" : "absolute inset-0",
                )}
                onError={() => setUnreadable(true)}
              />
            ) : (
              <span
                className={cn(
                  // Over the button, or what has been sent, at the bottom of the frame.
                  "flex size-full flex-col items-center justify-center gap-2 px-6 pt-4 pb-16 text-center",
                  state === "uploading" && "cover-rising",
                )}
              >
                <FileText aria-hidden className="size-icon-xl text-icon-secondary" />
                {fileName === null ? null : (
                  <span
                    className={cn(
                      "max-w-full type-body-m-strong wrap-anywhere text-text-primary",
                      compact ? "line-clamp-1" : "line-clamp-2",
                    )}
                  >
                    {fileName}
                  </span>
                )}
              </span>
            )}
            {state === "uploading" ? <span aria-hidden className="cover-thread" /> : null}
          </>
        ) : (
          <>
            {guide === undefined ? null : <Guide side={guide} />}
            <span
              className={cn(
                "absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-5 text-center",
                guide !== undefined && "document-invite",
              )}
            >
              {formats === undefined ? null : (
                <span className="type-body-s text-text-secondary">{formats}</span>
              )}
              <Button
                id={buttonId}
                variant="inverse"
                aria-labelledby={`${id}-action ${id}-label`}
                aria-describedby={error === null ? undefined : `${id}-error`}
                onClick={pick}
              >
                <Camera aria-hidden className="md:hidden" />
                <Upload aria-hidden className="hidden md:block" />
                <span id={`${id}-action`}>
                  <span className="md:hidden">Tirar ou escolher foto</span>
                  <span className="hidden md:inline">
                    {shape === "selfie" ? "Escolher foto" : "Escolher arquivo"}
                  </span>
                </span>
              </Button>
            </span>
          </>
        )}
        {state === "uploading" ? (
          <span
            className={cn(
              "glass absolute bottom-4 flex h-control-md items-center rounded-full px-4 type-body-m-strong whitespace-nowrap text-text-primary tabular-nums",
              centered ? "left-1/2 -translate-x-1/2" : "right-4",
            )}
          >
            Enviando {percent}%
          </span>
        ) : null}
        {state === "sent" ? (
          <>
            <span
              aria-hidden
              className={cn(
                "absolute top-4 flex size-8 items-center justify-center rounded-full bg-bg-success text-bg-canvas [&_svg]:size-icon-sm",
                centered ? "inset-x-0 mx-auto" : "left-4",
                "document-check",
              )}
            >
              <Check />
            </span>
            <Button
              id={buttonId}
              variant="glass"
              aria-labelledby={`${id}-action ${id}-label`}
              iconLeft={<Upload />}
              className={cn(
                "absolute bottom-4",
                centered ? "left-1/2 -translate-x-1/2" : "right-4",
              )}
              onClick={pick}
            >
              <span id={`${id}-action`}>Trocar</span>
            </Button>
          </>
        ) : null}
      </div>
      {error === null ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
      <span id={`${id}-label`} className="sr-only">
        {label}
      </span>
      <span aria-live="polite" className="sr-only">
        {state === "sent"
          ? `${label}: ${fileName ?? "arquivo"} enviado.`
          : state === "uploading"
            ? `Enviando: ${label}.`
            : ""}
      </span>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        tabIndex={-1}
        aria-hidden
        disabled={!takesFiles}
        className="sr-only"
        onChange={choose}
      />
    </div>
  );
}

export { DocumentField, type DocumentFieldProps, type DocumentFieldState };
