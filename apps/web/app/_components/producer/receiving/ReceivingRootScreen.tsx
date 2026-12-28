"use client";

import { Button } from "@access/ui/components/button";
import Link from "next/link";
import { useLayoutEffect } from "react";

import {
  currentStep,
  receivingRoot,
  type ReceivingStep,
  receivingSteps,
  stepHref,
} from "../../../_lib/producer/receiving-flow";
import type { ReceivingResult } from "../../../_lib/producer/receiving-result";
import { PageHeader } from "../PageHeader";
import { useProducer } from "../ProducerContext";
import { BalanceView, moneyTone } from "./BalanceView";
import { useMoney } from "./MoneyProvider";
import { MoneyNotice } from "./MoneyNotice";
import { ReceivingHeader, receivingLines, StepsCard } from "./ReceivingFrame";
import { heroActionClassName, ReceivingHero } from "./ReceivingHero";
import { Meanwhile } from "./ReceivingNext";
import { useReceiving } from "./ReceivingProvider";
import {
  ReceivingAccountNotice,
  ResultHero,
  useReceivingResult,
  useResultSteps,
} from "./ReceivingResult";

const useBrowserLayoutEffect = typeof window === "undefined" ? () => undefined : useLayoutEffect;

/** What the current step asks (Recebimento · Configuração, 501:5529, 520:5646, 520:5797, 520:5949). */
const summaries: Record<ReceivingStep, { title: string; description: string; retry?: string }> = {
  terms: {
    title: "Falta aceitar os termos",
    description: "Aceite os termos da BlindPay, a empresa que processa o Pix das suas vendas.",
  },
  data: {
    title: "Agora, seus dados",
    description: "Informe seus dados como estão no documento.",
    retry: "Seus dados da última vez voltam preenchidos. Confira e corrija o que precisar.",
  },
  documents: {
    title: "Faltam os documentos",
    description: "Envie seu documento, uma selfie e o comprovante de endereço.",
  },
};

const tones: Partial<Record<ReceivingResult, "warning" | "danger" | "success">> = {
  rfi: "warning",
  rejected: "danger",
};

/** BlindPay is reading what was sent: there is time for the event. */
const waits: ReadonlySet<ReceivingResult> = new Set(["in_review", "rfi_answered", "rfi_expired"]);

/**
 * `/producer/receiving` (SPEC-015 §6, 15H, F2): the summary of the Recebimento, on the phone and on the
 * desktop. The arch and what comes now, with the Etapas beside it (below, on the phone); under them, the
 * draft to go on with while BlindPay reads. Once the producer can sell, it is their money (SPEC-011 §7), also
 * while a request of BlindPay pauses an account that already received.
 */
export function ReceivingRootScreen() {
  const { producer, account } = useProducer();
  const flow = useReceiving();
  const result = useReceivingResult();
  const resultItems = useResultSteps(result);
  const { configuring, retry } = flow.stage;
  const current = currentStep(flow.progress);
  const summary = summaries[current];
  const href = stepHref(current);
  const steps = configuring
    ? receivingSteps(producer, flow.progress, {
        shown: current,
        detail: "Agora",
        retry,
        accountStopped: account.stopped,
      })
    : resultItems;
  const { money } = useMoney();
  const { arrived } = flow;
  const received =
    money !== null && (money.balance.dollarCents > 0 || money.withdrawals.length > 0);
  const showsMoney = !configuring && (producer.onboardingStatus === "ready" || received);

  useBrowserLayoutEffect(() => arrived(receivingRoot), [arrived]);

  if (showsMoney) {
    return (
      <div className="flex flex-col gap-5 md:gap-6">
        <div
          aria-hidden
          data-tone={moneyTone(money) ?? tones[result]}
          className="receiving-light"
        />
        <div className="md:hidden">
          <PageHeader title="Recebimento" description={receivingLines.money} />
        </div>
        <ReceivingHeader line={receivingLines.money} />
        <ReceivingAccountNotice />
        <BalanceView notice={<MoneyNotice result={result} />} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div
        aria-hidden
        data-tone={configuring ? undefined : tones[result]}
        className="receiving-light"
      />
      <div className="md:hidden">
        <PageHeader title="Recebimento" description={receivingLines.setup} />
      </div>
      <ReceivingHeader />
      <ReceivingAccountNotice />
      <div className="room">
        <div className="flex flex-col gap-4 md:gap-6 beside:flex-row beside:items-start">
          <div className="flex min-w-0 flex-col gap-4 md:gap-6 beside:flex-1">
            {configuring ? (
              <ReceivingHero
                steps={steps}
                title={summary.title}
                description={
                  retry && summary.retry !== undefined ? summary.retry : summary.description
                }
                action={
                  <Button asChild variant="inverse" size="l" className={heroActionClassName}>
                    <Link
                      href={href}
                      onNavigate={(event) => {
                        // The way of the flow: its entries in the history are kept in order.
                        event.preventDefault();
                        flow.go(href);
                      }}
                    >
                      Continuar
                    </Link>
                  </Button>
                }
              />
            ) : (
              <ResultHero result={result} steps={steps} />
            )}
            {!configuring && waits.has(result) ? <Meanwhile /> : null}
          </div>
          <StepsCard items={steps} className="beside:w-dashboard-aside beside:shrink-0" />
        </div>
      </div>
    </div>
  );
}
