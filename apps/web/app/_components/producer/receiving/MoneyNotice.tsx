"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";

import { formatDayMonth } from "../../../_lib/format";
import type { ReceivingResult } from "../../../_lib/producer/receiving-result";
import { rfiHref } from "../../../_lib/producer/rfi";
import { useProducer } from "../ProducerContext";
import { useReceiving } from "./ReceivingProvider";
import { useRfi } from "./RfiProvider";

/**
 * Over the balance, what BlindPay asked of a producer who already receives (Pausado, 737:32851): the
 * request to answer, the answer it is reading, or the deadline that passed. The withdrawals stop only
 * while the account is paused; an approved one keeps both the sales and the withdrawals.
 */
export function MoneyNotice({ result }: { result: ReceivingResult }) {
  const { producer } = useProducer();
  const flow = useReceiving();
  const { read, reload } = useRfi();
  const paused = producer.compliance.status !== "approved_rfi";
  const goesOn = paused ? "" : " As vendas e os saques continuam enquanto isso.";

  if (result === "rfi") {
    if (read.status === "failed") {
      return (
        <Alert
          tone="danger"
          action={
            <Button variant="ghost" size="s" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          <AlertTitle>Não deu para carregar o pedido da BlindPay</AlertTitle>
          <AlertDescription>Confira sua conexão e tente de novo.</AlertDescription>
        </Alert>
      );
    }
    const rfi = read.status === "loaded" ? read.rfi : null;
    if (rfi === null) {
      return null;
    }
    const deadline = formatDayMonth(rfi.expiresAt);
    return (
      <Alert
        tone="warning"
        action={
          <Button variant="ghost" size="s" onClick={() => flow.go(rfiHref())}>
            Responder
          </Button>
        }
      >
        <AlertTitle>{paused ? "Saques pausados" : "A BlindPay pediu mais informações"}</AlertTitle>
        <AlertDescription>
          {paused
            ? `A BlindPay pediu mais informações. Responda até ${deadline} para voltar a sacar.`
            : `Responda até ${deadline}.${goesOn}`}
        </AlertDescription>
      </Alert>
    );
  }
  if (result === "rfi_answered") {
    return (
      <Alert tone="neutral">
        <AlertTitle>{paused ? "Saques pausados" : "Resposta enviada"}</AlertTitle>
        <AlertDescription>
          A BlindPay analisa a sua resposta, o que pode levar até 1 dia útil.{goesOn}
        </AlertDescription>
      </Alert>
    );
  }
  if (result === "rfi_expired") {
    return (
      <Alert tone="warning">
        <AlertTitle>O prazo para responder terminou</AlertTitle>
        <AlertDescription>
          A BlindPay vai concluir a verificação sem a resposta.{goesOn}
        </AlertDescription>
      </Alert>
    );
  }
  return paused && result === "in_review" ? (
    <Alert tone="warning">
      <AlertTitle>Saques pausados</AlertTitle>
      <AlertDescription>
        A BlindPay está revendo sua conta. O resultado aparece aqui.
      </AlertDescription>
    </Alert>
  ) : null;
}
