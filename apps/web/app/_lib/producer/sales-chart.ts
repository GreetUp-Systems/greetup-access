import type { SalesPeriod, SalesSummary } from "../api/producer";
import { brasiliaDay, formatReais, formatShortDayMonth } from "../format";

/** One bar of the sales chart: a day, or a week in the 90 days (SPEC-018 B9). */
export interface ChartBar {
  /** First and last day, YYYY-MM-DD in Brasília. */
  from: string;
  to: string;
  tickets: number;
  salesCents: number;
}

/** Ninety thin bars cannot be read: the 90 days go by week, counted back from today. */
export function chartUnit(period: SalesPeriod): "day" | "week" {
  return period === "90d" ? "week" : "day";
}

export function chartBars(daily: SalesSummary["daily"], period: SalesPeriod): ChartBar[] {
  const size = chartUnit(period) === "week" ? 7 : 1;
  const bars: ChartBar[] = [];
  for (let end = daily.length; end > 0; end -= size) {
    const days = daily.slice(Math.max(0, end - size), end);
    bars.unshift({
      from: days[0]!.date,
      to: days[days.length - 1]!.date,
      tickets: days.reduce((sum, day) => sum + day.tickets, 0),
      salesCents: days.reduce((sum, day) => sum + day.salesCents, 0),
    });
  }
  return bars;
}

/** What the bars draw: one of the two numbers above them (SPEC-015 L1). */
export type ChartMetric = "sales" | "tickets";

/** The size of a bar: cents, or tickets. */
export function barValue(bar: ChartBar, metric: ChartMetric): number {
  return metric === "sales" ? bar.salesCents : bar.tickets;
}

/** The bar the chart reads when none is pointed: the best one, the latest on a tie. */
export function bestBar(bars: readonly ChartBar[], metric: ChartMetric): number | null {
  let best: number | null = null;
  bars.forEach((bar, index) => {
    const value = barValue(bar, metric);
    if (value > 0 && (best === null || value >= barValue(bars[best]!, metric))) {
      best = index;
    }
  });
  return best;
}

export function averageOf(bars: readonly ChartBar[], metric: ChartMetric): number {
  return bars.reduce((sum, bar) => sum + barValue(bar, metric), 0) / Math.max(1, bars.length);
}

/**
 * The lines of the scale, from zero, as the bars are measured: 2 to 4 of them, at round steps of 1, 2
 * or 5 × 10ⁿ reais or tickets, never above the highest bar.
 */
export function chartScale(highestValue: number, metric: ChartMetric): number[] {
  const unit = metric === "sales" ? 100 : 1;
  const highest = highestValue / unit;
  let step = 1;
  for (let power = 1; Math.floor(highest / step) > 3; power *= 10) {
    step = [power, 2 * power, 5 * power].find((next) => Math.floor(highest / next) <= 3) ?? power;
  }
  const lines = [0];
  for (let value = step; value <= highest; value += step) {
    lines.push(value * unit);
  }
  return lines;
}

const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** "R$ 0", "0", "500", "2 mil", "1,5 mil", "3 mi": short, since the reading has the exact value. */
export function scaleLabel(line: number, metric: ChartMetric): string {
  const value = metric === "sales" ? line / 100 : line;
  if (value === 0) {
    return metric === "sales" ? "R$ 0" : "0";
  }
  if (value >= 1_000_000) {
    return `${decimal.format(value / 1_000_000)} mi`;
  }
  return value >= 1_000 ? `${decimal.format(value / 1_000)} mil` : decimal.format(value);
}

/** "R$ 4.320", "36 ingressos", "1 ingresso". */
export function metricLabel(value: number, metric: ChartMetric): string {
  if (metric === "sales") {
    return `R$ ${formatReais(value)}`;
  }
  return `${decimal.format(value)} ${value >= 2 || value === 0 ? "ingressos" : "ingresso"}`;
}

/** "Média de R$ 728 por dia", "Média de 6,1 ingressos por semana". */
export function averageLabel(
  bars: readonly ChartBar[],
  metric: ChartMetric,
  unit: "day" | "week",
): string {
  const average = metricLabel(averageOf(bars, metric), metric);
  return `Média de ${average} por ${unit === "week" ? "semana" : "dia"}`;
}

const shortDay = (date: string): string => formatShortDayMonth(brasiliaDay(date));

/** "2 out", "29 set a 5 out"; the last bar is still open: "Hoje, até agora", "Esta semana". */
export function barWhen(bars: readonly ChartBar[], index: number, unit: "day" | "week"): string {
  const bar = bars[index]!;
  if (index === bars.length - 1) {
    return unit === "week" ? "Esta semana" : "Hoje, até agora";
  }
  return bar.from === bar.to ? shortDay(bar.from) : `${shortDay(bar.from)} a ${shortDay(bar.to)}`;
}

/** Under the value: the other number and how the bar compares, "36 ingressos · melhor dia". */
export function barDetail(
  bars: readonly ChartBar[],
  index: number,
  metric: ChartMetric,
  unit: "day" | "week",
): string {
  const bar = bars[index]!;
  const other =
    metric === "sales" ? metricLabel(bar.tickets, "tickets") : metricLabel(bar.salesCents, "sales");
  if (index === bestBar(bars, metric)) {
    return `${other} · ${unit === "week" ? "melhor semana" : "melhor dia"}`;
  }
  const average = averageOf(bars, metric);
  if (average === 0) {
    return other;
  }
  const difference = Math.round((barValue(bar, metric) / average - 1) * 100);
  if (difference === 0) {
    return `${other} · na média`;
  }
  return `${other} · ${Math.abs(difference)}% ${difference > 0 ? "acima" : "abaixo"} da média`;
}

/** The date under a bar, counted back from the last one so that today is always named. */
export function barDate(
  bars: readonly ChartBar[],
  index: number,
  period: SalesPeriod,
  compact: boolean,
): string | null {
  const last = bars.length - 1;
  if (index === last) {
    return chartUnit(period) === "day" ? "hoje" : compact ? "agora" : "esta semana";
  }
  const step = { "7d": 1, "30d": compact ? 10 : 7, "90d": compact ? 4 : 3 }[period];
  return (last - index) % step === 0 ? shortDay(bars[index]!.from) : null;
}
