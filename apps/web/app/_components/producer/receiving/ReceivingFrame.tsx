"use client";

import { Step, Steps } from "@access/ui/components/step";
import { cn } from "@access/ui/lib/utils";

import type { ReceivingStepItem } from "../../../_lib/producer/receiving-flow";

/** The line under the title: where the money goes, and the money itself once there can be some. */
export const receivingLines = {
  setup: "Para onde vai o dinheiro das vendas",
  money: "Seu saldo e seus saques",
} as const;

/** Desktop: the page's title and line (Cabeçalho da página of 301:2818). */
export function ReceivingHeader({
  line = receivingLines.setup,
  className,
}: {
  line?: string;
  className?: string;
}) {
  return (
    <header className={cn("hidden flex-col gap-2 md:flex", className)}>
      <h1 className="type-heading-h1 text-text-primary">Recebimento</h1>
      <p className="type-body-m text-text-tertiary">{line}</p>
    </header>
  );
}

/** A step of an Etapas list: the Recebimento's, or the event's stages. */
export interface StepsCardItem {
  key: string;
  title: string;
  state: ReceivingStepItem["state"];
  detail: string;
}

/** Figma: Etapas, a list of steps (Etapa, 294:71) in its card: the Recebimento's, the event's. */
export function StepsCard({
  items,
  className,
}: {
  items: readonly StepsCardItem[];
  className?: string;
}) {
  return (
    <section
      aria-label="Etapas"
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-6",
        className,
      )}
    >
      <h2 className="type-heading-h4 text-text-primary">Etapas</h2>
      <Steps>
        {items.map((item, index) => (
          <Step
            key={item.key}
            state={item.state}
            number={index + 1}
            title={item.title}
            detail={item.detail}
            showLine={index < items.length - 1}
          />
        ))}
      </Steps>
    </section>
  );
}
