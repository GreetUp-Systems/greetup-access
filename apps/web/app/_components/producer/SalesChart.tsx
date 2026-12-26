"use client";

import { cn } from "@access/ui/lib/utils";
import { ChevronRight } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, type ReactNode, useId, useState } from "react";

import type { SalesPeriod, SalesSummary } from "../../_lib/api/producer";
import { formatReais } from "../../_lib/format";
import {
  averageLabel,
  averageOf,
  barDate,
  barDetail,
  barValue,
  barWhen,
  bestBar,
  type ChartBar,
  chartBars,
  type ChartMetric,
  chartScale,
  chartUnit,
  metricLabel,
  scaleLabel,
} from "../../_lib/producer/sales-chart";

interface SalesChartProps {
  summary: SalesSummary;
  /** Vendas or Ingressos, chosen in the numbers above (SPEC-015 L1). */
  metric: ChartMetric;
  /** The phone's sizes and dates. */
  compact: boolean;
  /** A sale has just arrived: the reading goes to today's bar (L4). */
  arriving: boolean;
  className?: string;
}

/**
 * Figma: Gráfico de vendas (626:568), Período = Dias · Semanas, Largura = Desktop · Celular. The
 * reading above follows the bar pointed at by the finger, the mouse or the arrow keys, and goes back
 * to the best one; the dashed line is the average (SPEC-018 B8).
 */
export function SalesChart({ summary, metric, compact, arriving, className }: SalesChartProps) {
  const titleId = useId();
  const { period } = summary;
  const unit = chartUnit(period);
  const bars = chartBars(summary.daily, period);
  const sold = bestBar(bars, metric) !== null;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <h2 id={titleId} className="sr-only">
        {metric === "sales" ? "Vendas" : "Ingressos"} por {unit === "week" ? "semana" : "dia"}
      </h2>
      {/* Another period is another chart: its bars rise again, and nothing stays pointed. Another
          number is the same chart, whose bars slide to it. */}
      <Plot
        key={period}
        bars={bars}
        period={period}
        metric={metric}
        compact={compact}
        arriving={arriving}
        labelledBy={titleId}
        className={compact ? "h-chart-compact" : "min-h-chart flex-1"}
      />
      {sold ? (
        <SalesTable bars={bars} unit={unit}>
          <svg aria-hidden className="h-0-5 w-5 shrink-0">
            <AverageLine />
          </svg>
          {averageLabel(bars, metric, unit)}
        </SalesTable>
      ) : null}
    </div>
  );
}

function AverageLine() {
  return (
    <line
      x1="0"
      y1="1"
      x2="100%"
      y2="1"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeDasharray="6 4"
    />
  );
}

function Plot({
  bars,
  period,
  metric,
  compact,
  arriving,
  labelledBy,
  className,
}: {
  bars: ChartBar[];
  period: SalesPeriod;
  metric: ChartMetric;
  compact: boolean;
  arriving: boolean;
  labelledBy: string;
  className: string;
}) {
  const [pointed, setPointed] = useState<number | null>(null);
  const unit = chartUnit(period);
  const best = bestBar(bars, metric);
  const last = bars.length - 1;
  const highest = Math.max(...bars.map((bar) => barValue(bar, metric)));
  // A breath above the highest bar, so that it never touches the reading.
  const share = (value: number): number => (highest === 0 ? 0 : (value / (highest * 1.04)) * 100);
  const read = best === null ? null : (pointed ?? (arriving ? last : best));
  const readValue = read === null ? "" : metricLabel(barValue(bars[read]!, metric), metric);
  const center = read === null ? 0 : ((read + 0.5) / bars.length) * 100;

  const point = (event: PointerEvent<HTMLDivElement>): void => {
    const area = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - area.left) / area.width) * bars.length);
    setPointed(Math.min(last, Math.max(0, index)));
  };

  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const from = read ?? last;
    const target = {
      ArrowLeft: from - 1,
      ArrowDown: from - 1,
      ArrowRight: from + 1,
      ArrowUp: from + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      setPointed(Math.min(last, Math.max(0, target)));
    } else if (event.key === "Escape") {
      setPointed(null);
    }
  };

  return (
    <div className={cn("relative flex flex-col pt-16", className)}>
      <div className="relative ml-12 min-h-0 flex-1">
        {(best === null ? [0] : chartScale(highest, metric)).map((line) => (
          <div
            key={line}
            aria-hidden
            className="absolute inset-x-0 h-px bg-border-subtle"
            style={{ bottom: `${share(line)}%` }}
          >
            {best === null ? null : (
              <span className="absolute right-full mr-2 -translate-y-1/2 type-body-s whitespace-nowrap text-text-tertiary">
                {scaleLabel(line, metric)}
              </span>
            )}
          </div>
        ))}

        <div
          data-slot="sales-plot"
          role="slider"
          tabIndex={best === null ? undefined : 0}
          aria-labelledby={labelledBy}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={read ?? last}
          aria-valuetext={
            read === null
              ? "Nenhuma venda no período"
              : `${barWhen(bars, read, unit)}: ${readValue}, ${barDetail(bars, read, metric, unit)}`
          }
          className="absolute inset-0 flex touch-pan-y rounded-xs outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-border-accent"
          onPointerDown={point}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse" || event.buttons > 0) {
              point(event);
            }
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") {
              setPointed(null);
            }
          }}
          onKeyDown={move}
          onBlur={() => setPointed(null)}
        >
          {bars.map((bar, index) => (
            <span
              key={bar.from}
              data-slot="sales-bar"
              data-read={index === read}
              className="flex min-w-0 flex-1 justify-center overflow-hidden"
            >
              {/* The whole height, pushed down to its value: only the position moves. */}
              <span
                className={cn(
                  "chart-bar h-full w-3/4 max-w-6 rounded-t-xs",
                  index === read ? "bg-bg-accent" : "bg-chart-bar",
                )}
                style={{
                  transform:
                    barValue(bar, metric) === 0
                      ? "translateY(100%)"
                      : `translateY(calc(100% - max(2px, ${share(barValue(bar, metric))}%)))`,
                  animationDelay: `${Math.round((index / bars.length) * 240)}ms`,
                }}
              />
            </span>
          ))}
        </div>

        {read === null ? null : (
          <>
            <svg
              aria-hidden
              className="pointer-events-none absolute inset-x-0 h-0-5 w-full text-text-secondary"
              style={{ bottom: `${share(averageOf(bars, metric))}%` }}
            >
              <AverageLine />
            </svg>
            <span
              aria-hidden
              className="pointer-events-none absolute -top-1 w-px bg-border-strong"
              style={{
                left: `${center}%`,
                bottom: `calc(${share(barValue(bars[read]!, metric))}% + 4px)`,
              }}
            />
            {/* Over the bar, and inside the chart at both ends. */}
            <div className="pointer-events-none absolute inset-x-0 bottom-full @container">
              <div
                data-slot="sales-reading"
                className="flex w-fit flex-col pb-1-5 whitespace-nowrap"
                style={{
                  transform: `translateX(calc(${center}cqw + clamp(${-center}cqw, -50%, calc(${100 - center}cqw - 100%))))`,
                }}
              >
                <span className="type-body-s text-text-secondary">{barWhen(bars, read, unit)}</span>
                <span className="type-heading-h3 text-text-primary">{readValue}</span>
                <span className="type-body-s text-text-secondary">
                  {barDetail(bars, read, metric, unit)}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      <div aria-hidden className="mt-2 ml-12 flex h-5">
        {bars.map((bar, index) => {
          const date = barDate(bars, index, period, compact);
          const today = index === last;
          return (
            <span
              key={bar.from}
              className={cn(
                "flex min-w-0 flex-1",
                today && period !== "7d" ? "justify-end" : "justify-center",
              )}
            >
              {date === null ? null : (
                <span
                  className={cn(
                    "type-body-s whitespace-nowrap",
                    today ? "text-text-primary" : "text-text-tertiary",
                  )}
                >
                  {date}
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Rodapé: the average, and "Ver em tabela" with every number of the chart, the latest first. */
function SalesTable({
  bars,
  unit,
  children,
}: {
  bars: ChartBar[];
  unit: "day" | "week";
  /** The average, at the other end of the line. */
  children: ReactNode;
}) {
  return (
    <details className="group/table">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xs type-body-s text-text-secondary outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-border-accent [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">{children}</span>
        <span className="flex shrink-0 items-center gap-1 hover:text-text-primary">
          Ver em tabela
          <ChevronRight
            aria-hidden
            className="size-icon-sm transition-transform group-open/table:rotate-90"
          />
        </span>
      </summary>
      <div className="mt-3 max-h-chart-compact overflow-y-auto">
        <table className="w-full type-body-s text-text-primary">
          <thead className="text-text-tertiary">
            <tr>
              <th className="pb-2 text-left">{unit === "week" ? "Semana" : "Dia"}</th>
              <th className="pb-2 text-right">Ingressos</th>
              <th className="pb-2 text-right">Vendas</th>
            </tr>
          </thead>
          <tbody>
            {bars
              .map((bar, index) => (
                <tr key={bar.from} className="border-t border-border-subtle">
                  <td className="py-2">{barWhen(bars, index, unit)}</td>
                  <td className="py-2 text-right">{bar.tickets}</td>
                  <td className="py-2 text-right">R$ {formatReais(bar.salesCents)}</td>
                </tr>
              ))
              .reverse()}
          </tbody>
        </table>
      </div>
    </details>
  );
}
