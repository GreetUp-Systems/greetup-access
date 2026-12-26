"use client";

import { Image as ImageIcon, Upload } from "lucide-react";
import {
  type ChangeEvent,
  type ComponentProps,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";

import { Button } from "@access/ui/components/button";
import { EventArt } from "@access/ui/components/event-preview";
import { cn } from "@access/ui/lib/utils";

type CoverFieldState = "empty" | "uploading" | "sent" | "error";

type CoverFieldProps = Omit<ComponentProps<"div">, "onChange" | "onDragOver" | "onDrop"> & {
  /** Figma: Estado = Vazio · Enviando · Enviada · Erro. */
  state: CoverFieldState;
  /** The cover sent, shown in Enviada, and under the new one while it is replaced. */
  previewUrl?: string | null;
  /** Enviando: the image on its way, read from the device. */
  incomingUrl?: string | null;
  /** Enviando: 0 to 100. */
  progress?: number;
  /** Erro: what to do, under "Não foi possível usar esta imagem". */
  errorDetail?: ReactNode;
  /** The picker's types (the input's `accept`); a dropped file skips it, so the caller checks it. */
  accept: string;
  /** A file chosen in the picker or dropped on the field. */
  onFileSelect: (file: File) => void;
};

/**
 * Figma: Envio da capa (679:511). The event's 16:9 cover, sent on the event's own picture: the brand's
 * arches with the invitation; the image rising with what has been sent; the cover with "Trocar capa"
 * (the interface never removes it, SPEC-015 E7); or what went wrong and the way to another image. The
 * input is hidden: the button is the control, and a file can be dropped on the field. Over the picture
 * it is always the dark theme. The state is announced as it changes.
 */
function CoverField({
  state,
  previewUrl = null,
  incomingUrl = null,
  progress = 0,
  errorDetail,
  accept,
  onFileSelect,
  className,
  ...props
}: CoverFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const takesFiles = state !== "uploading";
  const percent = Math.round(Math.min(100, Math.max(0, progress)));
  const failed = state === "error";
  const inviting = state === "empty" || failed;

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
    <div
      data-slot="cover-field"
      data-state={state}
      data-theme="dark"
      style={{ "--sent": `${percent}%` } as CSSProperties}
      className={cn("relative w-full rounded-xl text-text-primary", className)}
      onDragOver={dragOver}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      {...props}
    >
      <EventArt
        src={state === "empty" ? null : previewUrl}
        data-scene="art"
        className={cn(
          "w-full rounded-xl",
          (over || failed) && "after:absolute after:inset-0 after:rounded-xl after:border-2",
          over ? "after:border-border-accent" : "after:border-border-danger",
        )}
      >
        {inviting ? (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-bg-overlay p-4 text-center">
            <span className="type-heading-h4">
              {failed ? (
                "Não foi possível usar esta imagem"
              ) : (
                <>
                  <span className="md:hidden">Escolha a imagem da capa</span>
                  <span className="hidden md:inline">Arraste a imagem para cá</span>
                </>
              )}
            </span>
            <span className="type-body-m text-text-secondary">
              {failed ? errorDetail : "JPG, PNG ou WebP até 5 MB, na horizontal"}
            </span>
            <Button
              variant="inverse"
              className="mt-2"
              aria-describedby={`${id}-status`}
              iconLeft={<ImageIcon />}
              onClick={pick}
            >
              {failed ? "Escolher outra imagem" : "Escolher imagem"}
            </Button>
          </span>
        ) : null}
        {state === "uploading" ? (
          <>
            {incomingUrl === null ? null : (
              <img
                src={incomingUrl}
                alt=""
                draggable={false}
                className="cover-rising size-full object-cover"
              />
            )}
            <span aria-hidden className="cover-thread" />
          </>
        ) : null}
      </EventArt>
      {state === "uploading" ? (
        <span className="glass absolute right-4 bottom-4 flex h-control-md items-center rounded-full px-4 type-body-m-strong tabular-nums">
          Enviando {percent}%
        </span>
      ) : null}
      {state === "sent" ? (
        <Button
          variant="glass"
          size="m"
          className="absolute right-4 bottom-4"
          aria-describedby={`${id}-status`}
          iconLeft={<Upload />}
          onClick={pick}
        >
          Trocar capa
        </Button>
      ) : null}

      <span id={`${id}-status`} aria-live="polite" className="sr-only">
        {state === "sent"
          ? "Capa enviada."
          : state === "uploading"
            ? "Enviando a capa."
            : failed
              ? "Não foi possível usar esta imagem."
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

export { CoverField, type CoverFieldProps, type CoverFieldState };
