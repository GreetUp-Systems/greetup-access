"use client";

import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import { ChevronRight } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useId, useState } from "react";

import type { SalesPeriod, SalesSummary } from "../../_lib/api/producer";
import { formatReais } from "../../_lib/format";
import { periodDays } from "../../_lib/producer/dashboard";
import {
  averageCents,
  barDate,
  barDetail,
  barWhen,
  bestBar,
  type ChartBar,
  chartBars,
  chartScale,
  chartUnit,
  scaleLabel,
} from "../../_lib/producer/sales-chart";

interface SalesChartProps {
  /** Null while it loads. */
  summary: SalesSummary | null;
  period: SalesPeriod;
  /** The phone's sizes and dates. */
  compact: boolean;
  /** Without anything published yet, it says when it fills (Primeiro evento). */
  published: boolean;
}

/**
 * Figma: Gráfico de vendas (626:568), Período = Dias · Semanas, Largura = Desktop · Celular. The
 * reading above follows the bar pointed at by the finger, the mouse or the arrow keys, and goes back
 * to the best one; the dashed line is the average (SPEC-018 B8).
 */
export function SalesChart({ summary, period, compact, published }: SalesChartProps) {
  const titleId = useId();
  const unit = chartUnit(period);
  const bars = summary === null ? null : chartBars(summary.daily, period);
  const sold = bars !== null && bestBar(bars) !== null;
  const height = compact ? "h-chart-compact" : "h-chart";

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "flex",
          compact ? "flex-col gap-1" : "items-center justify-between gap-3",
          !sold && "flex-row items-center justify-between gap-3",
        )}
      >
        <h3
          id={titleId}
          className={
            compact ? "type-body-s text-text-secondary" : "type-body-m-strong text-text-primary"
          }
        >
          {unit === "week" ? "Vendas por semana" : "Vendas por dia"}
        </h3>
        {sold ? (
          <span className="flex items-center gap-2 type-body-s text-text-secondary">
            <svg aria-hidden className="h-0-5 w-5 shrink-0">
              <AverageLine />
            </svg>
            Média de R$ {formatReais(averageCents(bars))} por {unit === "week" ? "semana" : "dia"}
          </span>
        ) : (
          <span className="type-body-s text-text-tertiary">
            {compact ? "" : "Últimos "}
            {periodDays[period]} dias
          </span>
        )}
      </div>

      {!published ? (
        <div className={cn("flex flex-col", height, compact ? "pb-1" : "pb-10")}>
          <div className="relative flex flex-1 items-center justify-center border-b border-border-subtle">
            <p className="w-full text-center type-body-s text-balance text-text-tertiary md:max-w-empty-text">
              As vendas por dia aparecem aqui quando o primeiro evento estiver à venda.
            </p>
          </div>
        </div>
      ) : bars === null ? (
        <Skeleton className={cn("w-full rounded-md", height)} />
      ) : (
        <>
          {/* Another period is another chart: its bars rise again, and nothing stays pointed. */}
          <Plot
            key={period}
            bars={bars}
            period={period}
            compact={compact}
            labelledBy={titleId}
            className={height}
          />
          {sold ? <SalesTable bars={bars} unit={unit} /> : null}
        </>
      )}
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
  compact,
  labelledBy,
  className,
}: {
  bars: ChartBar[];
  period: SalesPeriod;
  compact: boolean;
  labelledBy: string;
  className: string;
}) {
  const [pointed, setPointed] = useState<number | null>(null);
  const unit = chartUnit(period);
  const best = bestBar(bars);
  const last = bars.length - 1;
  const highest = Math.max(...bars.map((bar) => bar.salesCents));
  // A breath above the highest bar, so that it never touches the reading.
  const share = (cents: number): number => (highest === 0 ? 0 : (cents / (highest * 1.04)) * 100);
  const read = best === null ? null : (pointed ?? best);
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
        {(best === null ? [0] : chartScale(highest)).map((line) => (
          <div
            key={line}
            aria-hidden
            className="absolute inset-x-0 h-px bg-border-subtle"
            style={{ bottom: `${share(line)}%` }}
          >
            {best === null ? null : (
              <span className="absolute right-full mr-2 -translate-y-1/2 type-body-s whitespace-nowrap text-text-tertiary">
                {scaleLabel(line)}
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
              : `${barWhen(bars, read, unit)}: R$ ${formatReais(bars[read]!.salesCents)}, ${barDetail(bars, read, unit)}`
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
                    bar.salesCents === 0
                      ? "translateY(100%)"
                      : `translateY(calc(100% - max(2px, ${share(bar.salesCents)}%)))`,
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
              style={{ bottom: `${share(averageCents(bars))}%` }}
            >
              <AverageLine />
            </svg>
            <span
              aria-hidden
              className="pointer-events-none absolute -top-1 w-px bg-border-strong"
              style={{
                left: `${center}%`,
                bottom: `calc(${share(bars[read]!.salesCents)}% + 4px)`,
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
                <span className="type-heading-h3 text-text-primary">
                  R$ {formatReais(bars[read]!.salesCents)}
                </span>
                <span className="type-body-s text-text-secondary">
                  {barDetail(bars, read, unit)}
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

/** "Ver em tabela": every number of the chart, the latest first. */
function SalesTable({ bars, unit }: { bars: ChartBar[]; unit: "day" | "week" }) {
  return (
    <details className="group/table">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-xs [&::-webkit-details-marker]:hidden type-body-s text-text-secondary outline-none hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-border-accent">
        Ver em tabela
        <ChevronRight
          aria-hidden
          className="size-icon-sm transition-transform group-open/table:rotate-90"
        />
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
