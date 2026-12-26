"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import { Plus } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { getCustomerAttempt } from "../../../_lib/api/onboarding";
import { formatDayMonth, formatShortDayMonth } from "../../../_lib/format";
import type { SetupStep } from "../../../_lib/producer/dashboard";
import { newEventHref } from "../../../_lib/producer/event-flow";
import { stepHref } from "../../../_lib/producer/receiving-flow";
import {
  accountNotice,
  type ReceivingResult as Result,
  receivingResult,
  resultSteps,
  rfiConsequence,
} from "../../../_lib/producer/receiving-result";
import { rfiHref } from "../../../_lib/producer/rfi";
import { useSession } from "../../../_lib/session";
import { useProducer } from "../ProducerContext";
import { heroActionClassName, ReceivingHero } from "./ReceivingHero";
import { useReceiving } from "./ReceivingProvider";
import { useRfi } from "./RfiProvider";

/** The result the root shows, from the producer, the configuration and the request read. */
export function useReceivingResult(): Result {
  const { producer } = useProducer();
  const flow = useReceiving();
  const rfi = useRfi();
  return receivingResult(producer, { open: flow.stage.open, rfi: rfi.read });
}

/** The request's deadline (`expiresAt`), once it is read. */
function useRfiDeadline(): string | null {
  const { read } = useRfi();
  return read.status === "loaded" && read.rfi !== null ? read.rfi.expiresAt : null;
}

/** The Etapas beside a result (or a question of the request), with the account's notice. */
export function useResultSteps(result: Result) {
  const { producer, account } = useProducer();
  const deadline = useRfiDeadline();
  return resultSteps(producer, {
    result,
    rfiDeadline: deadline === null ? null : formatShortDayMonth(deadline),
    notice: accountNotice(producer, account),
  });
}

/**
 * The notice of the receiving account above the root's content (§6 "Conta de recebimento"): the
 * toast "Conta de recebimento" when the account failed (Conta com erro, 302:5193 and 301:4545; in
 * analysis above the result, 520:8833 and 520:9204; R3) or its resume gave up (R6), and Liberando ·
 * Falha (501:5323, 498:4144) when BlindPay's wallet could not be registered. "Tentar de novo"
 * prepares the account again, with the signature, in the Recebimento.
 */
export function ReceivingAccountNotice() {
  const { producer, account } = useProducer();
  const notice = accountNotice(producer, account);
  if (notice === null) {
    return null;
  }
  const retry = (
    <Button variant="ghost" size="s" loading={account.running} onClick={account.retry}>
      Tentar de novo
    </Button>
  );
  return notice === "account" ? (
    <Alert tone="danger" action={retry}>
      <AlertTitle>Conta de recebimento</AlertTitle>
      <AlertDescription>
        Não deu para preparar sua conta agora. As outras etapas seguem enquanto isso.
      </AlertDescription>
    </Alert>
  ) : (
    <Alert tone="danger" action={retry}>
      <AlertTitle>Não deu para liberar o recebimento</AlertTitle>
      <AlertDescription>
        Sua verificação está aprovada. Tente de novo em instantes.
      </AlertDescription>
    </Alert>
  );
}

/**
 * Figma: Mensagem da BlindPay, BlindPay's text as it came, under its label in Label/S: the reasons
 * of a refusal and each section of a request for information.
 */
export function BlindPayMessage({
  label,
  messages,
  className,
}: {
  label: string;
  messages: readonly string[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 rounded-md bg-bg-subtle p-4", className)}>
      <p className="type-label-s wrap-break-word text-text-tertiary">{label}</p>
      {messages.map((message, index) => (
        <p key={index} className="type-body-m wrap-break-word text-text-primary">
          {message}
        </p>
      ))}
    </div>
  );
}

/** The esqueleto of a Mensagem da BlindPay, its label and one line (Esqueleto mensagem, 520:10688). */
export function BlindPayMessageSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton className={cn("rounded-md", className)}>
      <div className="invisible flex flex-col gap-2 p-4">
        <span className="type-label-s">.</span>
        <span className="type-body-m">.</span>
      </div>
    </Skeleton>
  );
}

type RefusalReasons =
  { status: "loading" } | { status: "failed" } | { status: "loaded"; messages: string[] };

/** The reasons of the refusal, read live from BlindPay and never kept (SPEC-015 P3, R4). */
function useRefusalReasons(): { reasons: RefusalReasons; retry: () => void } {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [reasons, setReasons] = useState<RefusalReasons>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setReasons({ status: "loading" });
    void (async () => {
      try {
        const attempt = await getCustomerAttempt(await tokenRef.current());
        if (!cancelled) {
          const messages = attempt.reasons
            .map((reason) => reason.message)
            .filter((message) => message.trim() !== "");
          setReasons({ status: "loaded", messages });
        }
      } catch {
        if (!cancelled) {
          setReasons({ status: "failed" });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { reasons, retry: () => setAttempt((value) => value + 1) };
}

/**
 * Figma: Recebimento · Recusado (301:4010, 302:4856), Vários motivos (499:4574, 501:5276), Sem
 * motivo (520:11627, 520:11765) and Falha ao carregar o motivo (520:11888, 520:12063). A failure
 * to read the reasons still lets the producer correct and send again, through the terms (R2).
 */
function RejectedHero({ steps }: { steps: readonly SetupStep[] }) {
  const flow = useReceiving();
  const { reasons, retry } = useRefusalReasons();
  let detail: ReactNode = null;
  if (reasons.status === "loading") {
    detail = <BlindPayMessageSkeleton />;
  } else if (reasons.status === "failed") {
    detail = (
      <Alert
        tone="warning"
        action={
          <Button variant="ghost" size="s" onClick={retry}>
            Tentar de novo
          </Button>
        }
      >
        <AlertTitle>Não deu para carregar o motivo</AlertTitle>
        <AlertDescription>Você ainda pode corrigir e enviar de novo.</AlertDescription>
      </Alert>
    );
  } else if (reasons.messages.length > 0) {
    detail = (
      <BlindPayMessage label="Detalhe informado pela BlindPay" messages={reasons.messages} />
    );
  }
  return (
    <ReceivingHero
      steps={steps}
      status="rejected"
      title="A verificação foi recusada"
      description="Confira seus dados e documentos e envie de novo. A nova verificação começa pelos termos e traz preenchidos os dados que você já informou."
      action={
        <Button
          variant="inverse"
          size="l"
          className={heroActionClassName}
          onClick={() => flow.go(stepHref("terms"))}
        >
          Corrigir e enviar de novo
        </Button>
      }
    >
      {detail}
    </ReceivingHero>
  );
}

/**
 * Figma: Recebimento · Pendência (545:10102), with a request open: the deadline and "Responder", which
 * opens the questions; Carregando (520:10861) and Falha ao carregar (520:11193).
 */
function RfiHero({ steps }: { steps: readonly SetupStep[] }) {
  const { producer } = useProducer();
  const flow = useReceiving();
  const { read, reload } = useRfi();
  const rfi = read.status === "loaded" ? read.rfi : null;
  return (
    <ReceivingHero
      steps={steps}
      status="pending"
      title="A BlindPay pediu mais informações"
      description={
        read.status === "loading" ? (
          <Skeleton className="inline-block w-full rounded-sm">
            <span className="invisible">.</span>
          </Skeleton>
        ) : rfi === null ? null : (
          `Responda até ${formatDayMonth(rfi.expiresAt)}. ${rfiConsequence(producer)}`
        )
      }
      action={
        <Button
          variant="inverse"
          size="l"
          className={heroActionClassName}
          disabled={rfi === null}
          onClick={() => flow.go(rfiHref())}
        >
          Responder
        </Button>
      }
    >
      {read.status === "failed" ? (
        <Alert
          tone="danger"
          action={
            <Button variant="ghost" size="s" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          <AlertTitle>Não deu para carregar o pedido</AlertTitle>
          <AlertDescription>Confira sua conexão e tente de novo.</AlertDescription>
        </Alert>
      ) : null}
    </ReceivingHero>
  );
}

/** What each of the other results says (§6 "Resultados"); the arch has the wait. */
const heroes: Record<
  Exclude<Result, "rfi" | "rejected">,
  { status: "in_review" | "pending" | "approved"; title: string; description: string }
> = {
  // Figma: Recebimento · Em análise (301:3623, 302:4594).
  in_review: {
    status: "in_review",
    title: "Seus dados estão em análise",
    description:
      "A BlindPay costuma responder em poucos minutos, mas pode levar até 1 dia útil. O resultado aparece aqui.",
  },
  // Figma: Pendência · Respondida (499:4447, 501:5183).
  rfi_answered: {
    status: "in_review",
    title: "Resposta enviada",
    description:
      "A BlindPay analisa a sua resposta, o que pode levar até 1 dia útil. O resultado aparece aqui.",
  },
  // Figma: Pendência · Prazo encerrado (520:11360, 520:11501).
  rfi_expired: {
    status: "pending",
    title: "O prazo para responder terminou",
    description: "A BlindPay vai concluir a verificação sem a resposta. O resultado aparece aqui.",
  },
  // Figma: Recebimento · Liberando (301:4205, 302:4981); its failure is the notice above.
  releasing: {
    status: "approved",
    title: "Liberando o recebimento",
    description:
      "Sua verificação foi aprovada. Estamos ligando sua conta de recebimento à BlindPay. Leva alguns segundos.",
  },
  // Figma: Aprovada · Conta a caminho (498:4248, 501:5385); the resume finishes it (R6).
  account_on_way: {
    status: "approved",
    title: "Preparando sua conta",
    description:
      "Sua verificação foi aprovada. Estamos terminando sua conta de recebimento. Leva alguns segundos.",
  },
  // Figma: Recebimento · Pronto (301:4372, 302:5084).
  ready: {
    status: "approved",
    title: "Tudo pronto para vender",
    description:
      "Sua conta de recebimento está ativa e a verificação foi aprovada. O dinheiro das vendas cai direto nela.",
  },
};

/** The hero of a result of the verification. */
export function ResultHero({ result, steps }: { result: Result; steps: readonly SetupStep[] }) {
  if (result === "rejected") {
    return <RejectedHero steps={steps} />;
  }
  if (result === "rfi") {
    return <RfiHero steps={steps} />;
  }
  return (
    <ReceivingHero
      steps={steps}
      {...heroes[result]}
      action={
        result === "ready" ? (
          <Button asChild variant="inverse" size="l" className={heroActionClassName}>
            <Link href={newEventHref}>
              <Plus aria-hidden />
              Criar evento
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}
