"use client";

import { ArchWave } from "@access/ui/components/arch-wave";
import { Pix } from "@access/ui/components/pix";
import { TopBar } from "@access/ui/components/top-bar";
import { cn } from "@access/ui/lib/utils";
import { useRef } from "react";

import type { PurchaseView } from "../../_lib/api/purchases";
import { orderDescription } from "../../_lib/checkout";
import { useCopy } from "../../_lib/copy";
import { formatPrice } from "../../_lib/format";
import { EventCard } from "./CheckoutParts";
import { usePixWait } from "./usePixWait";

// Figma: Como pagar, the desktop's three steps (150:2370).
const steps = [
  "Abra o app do seu banco e escolha pagar com Pix.",
  "Leia o QR Code ao lado ou cole o código copia e cola.",
  "Confirme o pagamento. Esta tela atualiza sozinha quando ele chegar.",
];

const titles = {
  generating: "Finalize o pagamento",
  waiting: "Finalize o pagamento",
  received: "Falta só o ingresso",
  failed: "Pagamento não concluído",
} as const;

/**
 * Figma: the Pix from its creation to its end (SPEC-014 9E). Gerando (615:3452), Esperando
 * (615:3547 / 615:3767), Pagamento recebido (615:3603 / 615:3800) and Pix não concluído (615:3760 /
 * 176:5451). The issue of the tickets is FollowUpView's.
 */
export function PixView({
  purchase,
  scene,
  moved,
  busy,
  onRetry,
  onClose,
}: {
  purchase: PurchaseView;
  scene: keyof typeof titles;
  /** The scene took another's place on this screen, instead of being what it opened with. */
  moved: boolean;
  busy: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  // The API stops sending the code once it is paid; the plate still closes it.
  const codeRef = useRef(purchase.pixCode);
  codeRef.current = purchase.pixCode ?? codeRef.current;
  const code = codeRef.current ?? undefined;
  const { state: copyState, copy } = useCopy(null);
  const wait = usePixWait(scene);
  const received = scene === "received";

  return (
    <>
      {received ? null : (
        <TopBar className="md:hidden" type="modal" title="Pagar com Pix" onClose={onClose} />
      )}
      <div className="md:px-4">
        <main
          className={cn(
            "mx-auto w-full max-w-page-content px-4 pb-10 md:px-0 md:pt-10",
            // Phone: the confirmation stands alone, in the middle of the screen.
            received && "flex min-h-dvh flex-col justify-center md:block md:min-h-0",
          )}
        >
          <h1 className="hidden type-heading-h1 text-text-primary md:block">{titles[scene]}</h1>
          <div className="flex flex-col gap-4 md:mt-8 md:flex-row md:items-start md:gap-16">
            <div className="hidden min-w-0 flex-1 flex-col gap-4 md:flex">
              {scene === "generating" || scene === "waiting" ? (
                <section className="rounded-lg border border-border-subtle bg-bg-surface">
                  <h2 className="px-6 pt-6 pb-2 type-heading-h4 text-text-primary">Como pagar</h2>
                  <ol>
                    {steps.map((step, index) => (
                      <li
                        key={step}
                        className="flex items-center gap-4 border-b border-border-subtle px-6 py-3 last:border-b-0"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bg-subtle type-body-m-strong text-text-primary">
                          {index + 1}
                        </span>
                        <span className="type-body-l text-text-primary">{step}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
              <EventCard event={purchase.event} />
            </div>
            <div className="relative md:w-1/3 md:shrink-0">
              {received && moved ? <ArchWave className="delay-(--duration-entrada)" /> : null}
              <Pix
                state={
                  scene === "waiting" ? (copyState === "copied" ? "copied" : "awaiting") : scene
                }
                wait={wait}
                entering={moved}
                copyFailed={copyState === "failed"}
                total={formatPrice(purchase.totalCents ?? purchase.subtotalCents)}
                description={orderDescription(purchase)}
                code={code}
                onCopy={() => copy(code ?? "")}
                onRetry={onRetry}
                retrying={busy}
                refunded={purchase.status === "payment_refunded"}
              />
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
