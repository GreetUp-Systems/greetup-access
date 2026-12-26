"use client";

import { ChoiceRow, ChoiceRowItem } from "@access/ui/components/choice-row";
import { MetricChoice, MetricChoiceItem } from "@access/ui/components/metric-choice";
import { Skeleton } from "@access/ui/components/skeleton";
import { Trend } from "@access/ui/components/trend";
import { Ticket, Wallet } from "lucide-react";
import type { ReactNode } from "react";

import type { SalesPeriod, SalesSummary } from "../../_lib/api/producer";
import { formatReais, formatShortPrice } from "../../_lib/format";
import {
  periodDays,
  type SaleArrival,
  salesPeriods,
  salesTrend,
} from "../../_lib/producer/dashboard";
import type { ChartMetric } from "../../_lib/producer/sales-chart";
import { useCountUp } from "../../_lib/use-count-up";
import { SalesChart } from "./SalesChart";

function MetricTrend({ current, previous }: { current: number; previous: number }) {
  const trend = salesTrend(current, previous);
  return trend === null ? null : <Trend direction={trend.direction}>{trend.percent}%</Trend>;
}

function Loading({ children }: { children: string }) {
  return (
    <Skeleton className="rounded-sm">
      <span className="invisible">{children}</span>
    </Skeleton>
  );
}

/**
 * Figma: Visão geral of the Painel (284:1571; phone 291:2431): sales and tickets of the period
 * against the previous one, each choosing what the chart below draws, and the period beside them
 * (SPEC-015 L1). Until the first sale, `invitation` stands in the chart's place.
 */
export function SalesOverview({
  summary,
  period,
  onPeriodChange,
  metric,
  onMetricChange,
  arrival,
  invitation,
}: {
  /** Null while it loads. */
  summary: SalesSummary | null;
  period: SalesPeriod;
  onPeriodChange: (period: SalesPeriod) => void;
  metric: ChartMetric;
  onMetricChange: (metric: ChartMetric) => void;
  /** What the last reading brought, for the moment it is shown (L4). */
  arrival: SaleArrival | null;
  invitation: ReactNode | null;
}) {
  const tickets = summary?.tickets ?? 0;
  const sales = summary?.salesCents ?? 0;
  const ticketsShown = useCountUp(tickets);
  const salesShown = useCountUp(sales);
  const previous = summary?.previous ?? { tickets: 0, salesCents: 0 };

  return (
    <section
      aria-label="Visão geral"
      className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-surface p-4 md:gap-4 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MetricChoice
          aria-label="Número do gráfico"
          value={metric}
          onValueChange={(value) => onMetricChange(value as ChartMetric)}
          className="w-full md:w-auto"
        >
          <MetricChoiceItem
            value="sales"
            icon={<Wallet aria-hidden />}
            label="Vendas"
            trend={<MetricTrend current={sales} previous={previous.salesCents} />}
            currency="R$"
            className="flex-1 md:flex-none"
            added={
              arrival === null || arrival.salesCents === 0 ? null : (
                <span
                  key={[...arrival.keys].join()}
                  aria-hidden
                  data-slot="sale-added"
                  className="pointer-events-none absolute -bottom-3 left-2-5 z-10 sale-plus rounded-full bg-bg-success-subtle px-2-5 py-0-5 type-badge-m whitespace-nowrap text-text-success md:bottom-5 md:left-full md:-ml-2"
                >
                  + {formatShortPrice(arrival.salesCents)}
                </span>
              )
            }
          >
            {summary === null ? <Loading>21.840</Loading> : formatReais(salesShown)}
          </MetricChoiceItem>
          <MetricChoiceItem
            value="tickets"
            icon={<Ticket aria-hidden />}
            label="Ingressos"
            trend={<MetricTrend current={tickets} previous={previous.tickets} />}
            className="flex-1 md:flex-none"
          >
            {summary === null ? <Loading>182</Loading> : ticketsShown.toLocaleString("pt-BR")}
          </MetricChoiceItem>
        </MetricChoice>
        {invitation === null ? (
          <ChoiceRow
            size="s"
            aria-label="Período"
            value={period}
            onValueChange={(value) => onPeriodChange(value as SalesPeriod)}
            className="w-full md:w-max"
          >
            {salesPeriods.map((value) => (
              <ChoiceRowItem key={value} value={value} className="flex-1 md:flex-none">
                {periodDays[value]} dias
              </ChoiceRowItem>
            ))}
          </ChoiceRow>
        ) : null}
      </div>

      {invitation !== null ? (
        invitation
      ) : summary === null ? (
        <Skeleton className="h-chart-compact w-full rounded-md md:h-chart" />
      ) : (
        <>
          <SalesChart
            className="hidden flex-1 md:flex"
            summary={summary}
            metric={metric}
            compact={false}
            arriving={arrival !== null}
          />
          <SalesChart
            className="md:hidden"
            summary={summary}
            metric={metric}
            compact
            arriving={arrival !== null}
          />
        </>
      )}
    </section>
  );
}
