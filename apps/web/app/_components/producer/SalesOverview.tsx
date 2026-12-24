"use client";

import { Skeleton } from "@access/ui/components/skeleton";
import { Trend } from "@access/ui/components/trend";
import { cn } from "@access/ui/lib/utils";
import { Ticket, Wallet } from "lucide-react";
import type { ReactNode } from "react";

import type { SalesPeriod, SalesSummary } from "../../_lib/api/producer";
import { formatReais } from "../../_lib/format";
import { periodDays, salesTrend } from "../../_lib/producer/dashboard";
import { useCountUp } from "../../_lib/use-count-up";
import { SalesChart } from "./SalesChart";

interface OverviewProps {
  /** Null while it loads. */
  summary: SalesSummary | null;
  period: SalesPeriod;
  /** "Atualizado agora", "Atualizado há 5 min"; empty while it loads. */
  updated: string;
  /** Without anything published yet, the chart explains when it fills (Primeiro evento). */
  published: boolean;
}

/** The value of a number: whole reais after a smaller "R$", or the count; text/tertiary at zero. */
function SalesValue({ cents, compact }: { cents: number; compact?: boolean }) {
  return (
    <span className={cn("text-text-primary", cents === 0 && "text-text-tertiary")}>
      <span className={cn("text-text-tertiary", compact ? "type-heading-h4" : "type-heading-h3")}>
        R${" "}
      </span>
      <span className={compact ? "type-heading-h1" : "type-numeric-display"}>
        {formatReais(cents)}
      </span>
    </span>
  );
}

function Comparison({
  current,
  previous,
  days,
}: {
  current: number;
  previous: number;
  days: number;
}) {
  const trend = salesTrend(current, previous);
  if (trend === null) {
    return current === 0 ? (
      <span className="type-body-s text-text-tertiary">Sem vendas ainda</span>
    ) : null;
  }
  return (
    <span className="flex items-center gap-2">
      <Trend direction={trend.direction}>{trend.percent}%</Trend>
      <span className="type-body-s text-text-tertiary">vs. {days} dias antes</span>
    </span>
  );
}

/** Figma: a number of Visão geral on the desktop (Ingressos vendidos, Vendas), in a card. */
function StatCard({
  icon,
  label,
  highlighted = false,
  value,
  comparison,
}: {
  icon: ReactNode;
  label: string;
  highlighted?: boolean;
  value: ReactNode | null;
  comparison: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-3 rounded-lg border border-border-subtle p-5",
        highlighted && "bg-bg-subtle",
      )}
    >
      <span className="flex items-center gap-2 type-body-m text-text-secondary [&_svg]:size-icon-sm [&_svg]:text-icon-secondary">
        {icon}
        {label}
      </span>
      {value === null ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="w-fit rounded-sm">
            <span className="invisible type-numeric-display">21.840</span>
          </Skeleton>
          <Skeleton className="h-status-s w-fit rounded-full">
            <span className="invisible px-2 type-badge-s">12% vs. 30 dias</span>
          </Skeleton>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {value}
          {comparison}
        </div>
      )}
    </div>
  );
}

/** Figma: a number of Visão geral on the phone: the label with the trend, then the value. */
function MobileStat({
  icon,
  label,
  trend,
  value,
}: {
  icon: ReactNode;
  label: string;
  trend: ReactNode;
  value: ReactNode | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-2 type-body-m text-text-secondary [&>svg]:size-icon-sm [&>svg]:shrink-0 [&>svg]:text-icon-secondary">
        {icon}
        <span className="flex-1">{label}</span>
        {trend}
      </span>
      {value ?? (
        <Skeleton className="w-fit rounded-sm">
          <span className="invisible type-heading-h1">21.840</span>
        </Skeleton>
      )}
    </div>
  );
}

function MobileTrend({ current, previous }: { current: number; previous: number }) {
  const trend = salesTrend(current, previous);
  return trend === null ? null : <Trend direction={trend.direction}>{trend.percent}%</Trend>;
}

/**
 * Figma: Visão geral of the Painel (284:1571; phone 291:2431): tickets sold and sales of the
 * period against the previous one, and the sales per day.
 */
export function SalesOverview({
  summary,
  period,
  updated,
  published,
  className,
}: OverviewProps & { className?: string }) {
  const days = periodDays[period];
  const tickets = summary?.tickets ?? 0;
  const sales = summary?.salesCents ?? 0;
  const ticketsShown = useCountUp(tickets);
  const salesShown = useCountUp(sales);
  const previous = summary?.previous ?? { tickets: 0, salesCents: 0 };

  return (
    <section
      aria-label="Visão geral"
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-border-subtle bg-bg-surface p-5 md:gap-6 md:p-6",
        className,
      )}
    >
      <div className="hidden items-center justify-between gap-3 md:flex">
        <h2 className="type-heading-h4 text-text-primary">Visão geral</h2>
        <span className="type-body-s text-text-tertiary">{updated}</span>
      </div>

      <div className="hidden gap-4 md:flex">
        <StatCard
          icon={<Ticket aria-hidden />}
          label="Ingressos vendidos"
          value={
            summary === null ? null : (
              <span className="type-numeric-display text-text-primary">{ticketsShown}</span>
            )
          }
          comparison={<Comparison current={tickets} previous={previous.tickets} days={days} />}
        />
        <StatCard
          icon={<Wallet aria-hidden />}
          label="Vendas"
          highlighted
          value={summary === null ? null : <SalesValue cents={salesShown} />}
          comparison={<Comparison current={sales} previous={previous.salesCents} days={days} />}
        />
      </div>

      <div className="flex flex-col gap-5 md:hidden">
        <MobileStat
          icon={<Wallet aria-hidden />}
          label="Vendas"
          trend={<MobileTrend current={sales} previous={previous.salesCents} />}
          value={summary === null ? null : <SalesValue cents={salesShown} compact />}
        />
        <div role="separator" className="h-px bg-border-subtle" />
        <MobileStat
          icon={<Ticket aria-hidden />}
          label="Ingressos vendidos"
          trend={<MobileTrend current={tickets} previous={previous.tickets} />}
          value={
            summary === null ? null : (
              <span className="type-heading-h1 text-text-primary">{ticketsShown}</span>
            )
          }
        />
      </div>

      <div className="hidden md:block">
        <SalesChart summary={summary} period={period} compact={false} published={published} />
      </div>
      <div className="md:hidden">
        <SalesChart summary={summary} period={period} compact published={published} />
      </div>
    </section>
  );
}
