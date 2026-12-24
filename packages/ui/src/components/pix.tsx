"use client";

import { Check, Copy } from "lucide-react";
import { type ComponentProps, useEffect, useId, useRef } from "react";

import { Button } from "@access/ui/components/button";
import { QrPlate, type QrPlateState } from "@access/ui/components/qr-plate";
import { Status, type StatusState } from "@access/ui/components/status";
import { cn } from "@access/ui/lib/utils";

/** Figma: Estado (Gerando 614:91, Aguardando 61:127, Copiado, Pago 61:630, Falhou 61:649). */
type PixState = "generating" | "awaiting" | "copied" | "received" | "failed";

const plates: Record<PixState, QrPlateState> = {
  generating: "loading",
  awaiting: "code",
  copied: "code",
  received: "received",
  failed: "failed",
};

const badges: Record<Exclude<PixState, "received">, StatusState> = {
  generating: "generating",
  awaiting: "awaiting",
  copied: "awaiting",
  failed: "failed",
};

/** How long the person has been waiting in this state; a long wait changes the words. */
type PixWait = "start" | "middle" | "long";

type PixProps = Omit<ComponentProps<"section">, "children"> & {
  state: PixState;
  /** The total, formatted ("R$ 264,00"). */
  total: string;
  /** "Festival de Inverno · 2 × Pista". */
  description: string;
  /** The Pix copia e cola; the QR is drawn from it. Required while awaiting. */
  code?: string | undefined;
  wait?: PixWait;
  /** The card comes with a change of scene: its code is built, not just there. */
  entering?: boolean;
  onCopy?: () => void;
  /** The browser refused to copy: the code is left selected, for the person to copy it. */
  copyFailed?: boolean;
  onRetry?: () => void;
  /** "Tentar novamente" is starting a new order. */
  retrying?: boolean;
  /** Falhou: the Pix arrived and went back to who paid it. */
  refunded?: boolean;
};

function awaitingHint(copied: boolean, copyFailed: boolean, wait: PixWait): string {
  if (copyFailed) {
    return "O código está selecionado acima. Copie por ele ou leia o QR Code.";
  }
  if (wait === "long") {
    return "Ainda não recebemos o Pix. Se você já pagou, pode fechar: o ingresso vai para o seu e-mail.";
  }
  if (wait === "middle") {
    return "Esperando a confirmação do seu banco. Esta tela muda sozinha.";
  }
  return copied
    ? "Código copiado. Cole no app do seu banco para pagar."
    : "Abra o app do seu banco e escolha Pix.";
}

/**
 * Figma: Pix (61:678). The payment card of the checkout. Each state keeps its own texts and the
 * badge's tone, and the plate is one from the first to the last (SPEC-014 M14): the code closes
 * into the check or the alert. Gerando already takes the size of the card with the code. The expiry
 * countdown (Tempo) stays hidden until the Pix validity is measured (SPEC-014 A4).
 */
function Pix({
  state,
  total,
  description,
  code,
  wait = "start",
  entering = false,
  onCopy,
  copyFailed = false,
  onRetry,
  retrying = false,
  refunded = false,
  className,
  ...props
}: PixProps) {
  const titleId = useId();
  const copied = state === "copied";
  const received = state === "received";
  const codeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (copyFailed && codeRef.current !== null) {
      window.getSelection()?.selectAllChildren(codeRef.current);
    }
  }, [copyFailed]);

  return (
    <section
      data-slot="pix"
      data-state={state}
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col gap-4 rounded-md border border-border-subtle bg-bg-surface p-6",
        received && "border-border-success",
        state === "failed" && "border-border-danger",
        className,
      )}
      {...props}
    >
      {received ? null : (
        <>
          <div className="flex items-center gap-2">
            <h2 id={titleId} className="flex-1 type-heading-h4 text-text-primary">
              Pague com Pix
            </h2>
            <Status status={badges[state]} size="s" />
          </div>

          <div className="flex flex-col gap-1">
            <span className="type-body-s text-text-secondary">Total</span>
            <span className="type-heading-h2 text-text-primary">{total}</span>
            <span className="type-body-s text-text-secondary">{description}</span>
          </div>
        </>
      )}

      <QrPlate
        className="self-center"
        state={plates[state]}
        value={code}
        label="QR Code do Pix"
        listening={state === "awaiting" || copied}
        entering={entering}
      />

      {received ? (
        <>
          <h2 id={titleId} className="text-center type-heading-h3 text-text-primary">
            Pagamento recebido
          </h2>
          <p className="text-center type-body-m text-text-secondary" aria-live="polite">
            {wait === "long"
              ? "Está demorando mais que o normal. Pode fechar esta tela: o ingresso vai para o seu e-mail quando sair."
              : "Não precisa pagar de novo."}
          </p>
        </>
      ) : state === "failed" ? (
        <>
          <p className="text-center type-heading-h4 text-text-danger">Não concluído</p>
          <Button variant="inverse" size="l" loading={retrying} onClick={onRetry}>
            Tentar novamente
          </Button>
          <p className="type-body-s text-text-danger">
            {refunded ? "O Pix foi devolvido para você." : "O pagamento não foi concluído."} Tente
            novamente ou volte ao evento.
          </p>
        </>
      ) : (
        <div className="grid">
          {state === "generating" ? (
            <p className="col-start-1 row-start-1 type-body-s text-text-tertiary">
              Gerando seu código. Leva um instante.
            </p>
          ) : null}
          <div
            inert={state === "generating"}
            className={cn(
              "col-start-1 row-start-1 flex min-w-0 flex-col gap-4",
              state === "generating" && "invisible",
            )}
          >
            <div className="flex flex-col gap-2">
              {copied ? (
                <span className="flex items-center gap-1-5 type-body-s text-text-success [&_svg]:size-icon-sm [&_svg]:text-icon-success">
                  <Check aria-hidden />
                  Copiado
                </span>
              ) : (
                <span className="type-body-s text-text-secondary">Pix copia e cola</span>
              )}
              <div className="flex h-control-md items-center rounded-md bg-bg-subtle px-4">
                <span ref={codeRef} className="truncate type-mono-m text-text-secondary">
                  {code}
                </span>
              </div>
            </div>
            <Button
              variant="inverse"
              size="l"
              iconLeft={copied ? <Check /> : <Copy />}
              onClick={onCopy}
            >
              {copied ? "Código copiado" : copyFailed ? "Não deu para copiar" : "Copiar código"}
            </Button>
            <p className="min-h-8 type-body-s text-text-tertiary" aria-live="polite">
              {awaitingHint(copied, copyFailed, wait)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export { Pix, type PixProps, type PixState, type PixWait };
