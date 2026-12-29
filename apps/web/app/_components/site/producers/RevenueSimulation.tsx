"use client";

import { Slider } from "@access/ui/components/slider";
import { useState } from "react";

import type { SellingTerms } from "../../../_lib/api/listing";
import { formatReais } from "../../../_lib/format";
import { revenueNote, simulationRange } from "../../../_lib/site/producers-page";
import { useCountUp } from "../../../_lib/use-count-up";

/** Figma: Simulação (743:6888): the revenue of an event, by its price and its public. */
export function RevenueSimulation({ terms }: { terms: SellingTerms | null }) {
  const { price: prices, tickets: amounts } = simulationRange(terms);
  const [price, setPrice] = useState(prices.initial);
  const [tickets, setTickets] = useState(amounts.initial);
  const revenue = useCountUp(price * tickets * 100);
  const count = tickets.toLocaleString("pt-BR");
  return (
    <div className="flex flex-col gap-8 rounded-xl border border-border-subtle bg-bg-surface p-6 md:p-10">
      <div className="flex flex-col gap-2 border-b border-border-subtle pb-8">
        <p className="type-body-m text-text-secondary">
          Receita com {count} ingressos a R$ {price}
        </p>
        <p
          aria-live="polite"
          className="type-display-l whitespace-nowrap text-text-primary tabular-nums md:type-display-xl"
        >
          R$ {formatReais(revenue)}
        </p>
        <p className="min-h-10 type-body-m text-pretty text-text-secondary">
          {revenueNote(price * tickets * 100, terms)}
        </p>
      </div>
      <Slider
        label="Preço do ingresso"
        valueText={`R$ ${price}`}
        min={prices.min}
        max={prices.max}
        step={prices.step}
        value={price}
        onValueChange={setPrice}
      />
      <Slider
        label="Ingressos"
        valueText={count}
        min={amounts.min}
        max={amounts.max}
        step={amounts.step}
        value={tickets}
        onValueChange={setTickets}
      />
    </div>
  );
}
