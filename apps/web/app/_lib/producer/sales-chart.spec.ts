import {
  averageLabel,
  averageOf,
  barDate,
  barDetail,
  barWhen,
  bestBar,
  type ChartBar,
  chartBars,
  chartScale,
  metricLabel,
  scaleLabel,
} from "./sales-chart";

/** Days up to 6 October 2026, with one ticket of R$ 120 per unit given. */
function daily(tickets: number[]) {
  return tickets.map((count, index) => ({
    date: new Date(Date.UTC(2026, 9, 6 - (tickets.length - 1 - index))).toISOString().slice(0, 10),
    tickets: count,
    salesCents: count * 12_000,
  }));
}

const dates = (bars: ChartBar[], ...rest: ["7d" | "30d" | "90d", boolean]) =>
  bars.map((_, index) => barDate(bars, index, ...rest)).filter((date) => date !== null);

describe("chartBars", () => {
  it("has a bar per day in 7 and 30 days", () => {
    const bars = chartBars(daily([1, 0, 3]), "30d");
    expect(bars).toHaveLength(3);
    expect(bars[2]).toEqual({
      from: "2026-10-06",
      to: "2026-10-06",
      tickets: 3,
      salesCents: 36_000,
    });
  });

  it("turns 90 days into 13 weeks counted back from today, losing no sale", () => {
    const days = daily(Array.from({ length: 90 }, (_, index) => index % 5));
    const bars = chartBars(days, "90d");
    expect(bars).toHaveLength(13);
    expect(bars[12]).toMatchObject({ from: "2026-09-30", to: "2026-10-06" });
    // Ninety is 12 weeks and 6 days: the oldest is the short one.
    expect(bars[0]).toMatchObject({ from: "2026-07-09", to: "2026-07-14" });
    const total = (rows: Array<{ salesCents: number }>) =>
      rows.reduce((sum, row) => sum + row.salesCents, 0);
    expect(total(bars)).toBe(total(days));
  });
});

describe("chartScale", () => {
  it("uses two to four round lines, none above the highest bar", () => {
    expect(chartScale(432_000, "sales")).toEqual([0, 200_000, 400_000]);
    expect(chartScale(888_000, "sales")).toEqual([0, 500_000]);
    expect(chartScale(12_000, "sales")).toEqual([0, 5_000, 10_000]);
    expect(chartScale(300, "sales")).toEqual([0, 100, 200, 300]);
    for (let reais = 1; reais < 3_000_000; reais = Math.ceil(reais * 1.37)) {
      const lines = chartScale(reais * 100, "sales");
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines.length).toBeLessThanOrEqual(4);
      expect(lines.at(-1)).toBeLessThanOrEqual(reais * 100);
    }
  });

  it("writes them short", () => {
    expect(
      [0, 50_000, 200_000, 150_000, 300_000_000].map((line) => scaleLabel(line, "sales")),
    ).toEqual(["R$ 0", "500", "2 mil", "1,5 mil", "3 mi"]);
  });

  it("counts tickets one by one, without the currency", () => {
    expect(chartScale(36, "tickets")).toEqual([0, 10, 20, 30]);
    expect(chartScale(3, "tickets")).toEqual([0, 1, 2, 3]);
    expect(chartScale(1, "tickets")).toEqual([0, 1]);
    expect([0, 20, 1_500].map((line) => scaleLabel(line, "tickets"))).toEqual([
      "0",
      "20",
      "1,5 mil",
    ]);
  });
});

describe("the reading of a bar", () => {
  const bars = chartBars(daily([2, 4, 1, 3, 0]), "7d");

  it("picks the best one, the latest on a tie, and none without sales", () => {
    expect(bestBar(bars, "sales")).toBe(1);
    expect(bestBar(chartBars(daily([3, 1, 3]), "7d"), "sales")).toBe(2);
    expect(bestBar(chartBars(daily([0, 0]), "7d"), "sales")).toBeNull();
  });

  it("says when it was, and that the last one is still open", () => {
    expect(barWhen(bars, 0, "day")).toBe("2 out");
    expect(barWhen(bars, 4, "day")).toBe("Hoje, até agora");
    const weeks = chartBars(daily(Array(14).fill(1)), "90d");
    expect(barWhen(weeks, 0, "week")).toBe("23 set a 29 set");
    expect(barWhen(weeks, 1, "week")).toBe("Esta semana");
  });

  it("compares it with the average, days without sales included", () => {
    expect(averageOf(bars, "sales")).toBe(24_000);
    expect(bars.map((_, index) => barDetail(bars, index, "sales", "day"))).toEqual([
      "2 ingressos · na média",
      "4 ingressos · melhor dia",
      "1 ingresso · 50% abaixo da média",
      "3 ingressos · 50% acima da média",
      "0 ingressos · 100% abaixo da média",
    ]);
    const empty = chartBars(daily([0, 0]), "7d");
    expect(barDetail(empty, 0, "sales", "day")).toBe("0 ingressos");
  });

  it("reads the tickets with what they brought", () => {
    expect(metricLabel(1, "tickets")).toBe("1 ingresso");
    expect(metricLabel(0.4, "tickets")).toBe("0,4 ingresso");
    expect(metricLabel(36, "tickets")).toBe("36 ingressos");
    expect(metricLabel(432_000, "sales")).toBe("R$ 4.320");
    expect(barDetail(bars, 1, "tickets", "day")).toBe("R$ 480 · melhor dia");
    expect(barDetail(bars, 2, "tickets", "week")).toBe("R$ 120 · 50% abaixo da média");
    expect(averageLabel(bars, "tickets", "day")).toBe("Média de 2 ingressos por dia");
    expect(averageLabel(bars, "sales", "week")).toBe("Média de R$ 240 por semana");
  });

  it("picks the best day of the number that is drawn", () => {
    // Many cheap tickets one day, a few dear ones on another.
    const mixed = chartBars(
      [
        { date: "2026-10-05", tickets: 10, salesCents: 20_000 },
        { date: "2026-10-06", tickets: 2, salesCents: 50_000 },
      ],
      "7d",
    );
    expect(bestBar(mixed, "tickets")).toBe(0);
    expect(bestBar(mixed, "sales")).toBe(1);
  });
});

describe("barDate", () => {
  it("names the dates that fit, today always among them", () => {
    const month = chartBars(daily(Array(30).fill(1)), "30d");
    expect(dates(month, "30d", false)).toEqual(["8 set", "15 set", "22 set", "29 set", "hoje"]);
    expect(dates(month, "30d", true)).toEqual(["16 set", "26 set", "hoje"]);
    const quarter = chartBars(daily(Array(90).fill(1)), "90d");
    expect(dates(quarter, "90d", false)).toEqual([
      "9 jul",
      "29 jul",
      "19 ago",
      "9 set",
      "esta semana",
    ]);
    expect(dates(quarter, "90d", true)).toEqual(["9 jul", "5 ago", "2 set", "agora"]);
    expect(dates(chartBars(daily(Array(7).fill(1)), "7d"), "7d", true)).toHaveLength(7);
  });
});
