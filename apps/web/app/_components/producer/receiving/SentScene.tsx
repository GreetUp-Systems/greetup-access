"use client";

import { Button } from "@access/ui/components/button";
import { Dialog, DialogDescription, DialogScene, DialogTitle } from "@access/ui/components/dialog";
import { StepArch } from "@access/ui/components/step-arch";
import { useEffect, useRef } from "react";

import { useReceiving } from "./ReceivingProvider";
import { useResultSteps } from "./ReceivingResult";

const words = {
  verification: {
    title: "Enviado para verificação",
    text: "A BlindPay costuma responder em poucos minutos, mas pode levar até 1 dia útil.",
  },
  answer: {
    title: "Resposta enviada",
    text: "A BlindPay analisa a sua resposta, o que pode levar até 1 dia útil.",
  },
} as const;

/**
 * Figma: Enviado para verificação and Resposta enviada (708:26804, 708:26838; SPEC-015 F14). The whole screen once the verification, or the answer to
 * BlindPay's request, has been sent: the arch with the last piece running, and the way to the summary,
 * which is already behind it.
 */
export function SentScene() {
  const { justSent, setJustSent } = useReceiving();
  const steps = useResultSteps("in_review");
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Kept while it closes.
  const last = useRef<"verification" | "answer">("verification");
  if (justSent !== null) {
    last.current = justSent;
  }
  const { title, text } = words[last.current];

  useEffect(() => {
    if (justSent !== null) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [justSent]);

  return (
    <Dialog
      open={justSent !== null}
      onOpenChange={(open) => (open ? undefined : setJustSent(null))}
    >
      <DialogScene>
        <div className="m-auto flex w-full max-w-question flex-col items-center gap-6 px-4 py-8 text-center">
          <StepArch
            aria-label="Etapas"
            states={steps.map((step) => step.state)}
            caption="etapas prontas"
            showCount={false}
            className="w-arch-l md:w-arch-xl"
          />
          <div className="flex flex-col gap-2 rise">
            <DialogTitle
              ref={titleRef}
              tabIndex={-1}
              className="type-heading-h2 text-balance outline-none md:type-heading-h1"
            >
              {title}
            </DialogTitle>
            <DialogDescription className="mx-auto max-w-empty-text text-balance">
              {text}
            </DialogDescription>
          </div>
          <Button
            variant="inverse"
            size="l"
            className="rise w-full md:w-auto"
            onClick={() => setJustSent(null)}
          >
            Ver o andamento
          </Button>
        </div>
      </DialogScene>
    </Dialog>
  );
}
