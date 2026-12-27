"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { ExternalLink } from "lucide-react";
import { useState } from "react";

import { createTermsSession } from "../../../_lib/api/onboarding";
import { receivingRoot } from "../../../_lib/producer/receiving-flow";
import { isTermsUrl, termsRedirectUrl } from "../../../_lib/producer/terms";
import { useSession } from "../../../_lib/session";
import { FormFrame } from "./FormFrame";
import { useReceiving } from "./ReceivingProvider";
import { Registration } from "./Registration";
import { useStepRoute } from "./useStepRoute";

const description =
  "É a empresa que processa o Pix das suas vendas e entrega o dinheiro na sua conta de recebimento.";
const retryDescription =
  "Cada verificação pede um novo aceite dos termos da BlindPay. Depois do aceite, seus dados voltam preenchidos para você corrigir, e os documentos são enviados de novo.";

/**
 * Figma: Recebimento · Termos (706:20868, 708:26882) and Falha ao abrir (706:21123, 708:26971); Sem aceite
 * and Nova tentativa are the same screen with their words. BlindPay's terms open on its site
 */
export function TermsScreen() {
  const { getToken } = useSession();
  const flow = useReceiving();
  const route = useStepRoute("terms");
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);

  if (route.passo === null) {
    return null;
  }

  const open = async (): Promise<void> => {
    flow.setTermsNotAccepted(false);
    setFailed(false);
    setOpening(true);
    try {
      const { url } = await createTermsSession(
        await getToken(),
        termsRedirectUrl(window.location.origin),
      );
      if (!isTermsUrl(url)) {
        throw new Error("The terms' address is not https.");
      }
      // The page leaves for BlindPay; the button keeps its spinner until it does.
      window.location.assign(url);
    } catch {
      setOpening(false);
      setFailed(true);
    }
  };

  let notice = null;
  if (failed) {
    notice = (
      <Alert
        tone="danger"
        action={
          <Button variant="ghost" size="s" onClick={() => void open()}>
            Tentar de novo
          </Button>
        }
      >
        <AlertTitle>Não deu para abrir os termos</AlertTitle>
        <AlertDescription>Confira sua conexão e tente de novo.</AlertDescription>
      </Alert>
    );
  } else if (flow.termsNotAccepted) {
    notice = (
      <Alert tone="warning">
        <AlertTitle>Os termos não foram aceitos</AlertTitle>
        <AlertDescription>Para continuar, aceite os termos da BlindPay.</AlertDescription>
      </Alert>
    );
  }

  return (
    <FormFrame
      href={route.href}
      stage="Termos"
      title="Primeiro, os termos da BlindPay"
      help={flow.stage.retry ? retryDescription : description}
      notice={notice}
      action="Ler e aceitar os termos"
      actionIcon={<ExternalLink aria-hidden />}
      loading={opening}
      note="Os termos abrem no site da BlindPay. Depois do aceite, você volta para cá."
      onSubmit={() => {
        void open();
        return undefined;
      }}
      onBack={() => flow.back(receivingRoot)}
      aside={<Registration />}
    />
  );
}
