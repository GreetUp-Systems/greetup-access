import { dayRange, isCalendarDate, listingPresets, presetRange } from "./listing-when";

/** The days of a preset, both included, as Brasília sees them. */
function days(preset: (typeof listingPresets)[number], now: string): [string, string] {
  const { from, to } = presetRange(preset, new Date(now));
  const date = (instant: number) => new Date(instant - 3 * 3_600_000).toISOString().slice(0, 10);
  return [date(from.getTime()), date(to.getTime() - 1)];
}

describe("presetRange", () => {
  // Wednesday, 7 October 2026, noon in Brasília.
  const wednesday = "2026-10-07T15:00:00Z";

  it("knows today, tomorrow, the week to Sunday and the month to its last day", () => {
    expect(days("today", wednesday)).toEqual(["2026-10-07", "2026-10-07"]);
    expect(days("tomorrow", wednesday)).toEqual(["2026-10-08", "2026-10-08"]);
    expect(days("week", wednesday)).toEqual(["2026-10-07", "2026-10-11"]);
    expect(days("month", wednesday)).toEqual(["2026-10-07", "2026-10-31"]);
    expect(days("month", "2028-02-10T15:00:00Z")).toEqual(["2028-02-10", "2028-02-29"]);
    expect(days("month", "2026-12-24T15:00:00Z")).toEqual(["2026-12-24", "2026-12-31"]);
  });

  it("has the weekend from Friday to Sunday, and only what is left of it once it starts", () => {
    expect(days("weekend", wednesday)).toEqual(["2026-10-09", "2026-10-11"]);
    expect(days("weekend", "2026-10-09T15:00:00Z")).toEqual(["2026-10-09", "2026-10-11"]);
    expect(days("weekend", "2026-10-10T15:00:00Z")).toEqual(["2026-10-10", "2026-10-11"]);
    expect(days("weekend", "2026-10-11T15:00:00Z")).toEqual(["2026-10-11", "2026-10-11"]);
    expect(days("week", "2026-10-11T15:00:00Z")).toEqual(["2026-10-11", "2026-10-11"]);
  });

  it("changes the day at Brasília's midnight, not at UTC's", () => {
    expect(days("today", "2026-10-08T02:59:59Z")).toEqual(["2026-10-07", "2026-10-07"]);
    expect(days("today", "2026-10-08T03:00:00Z")).toEqual(["2026-10-08", "2026-10-08"]);
  });
});

describe("dayRange", () => {
  it("includes both days", () => {
    expect(dayRange("2026-10-31", "2026-11-01")).toEqual({
      from: new Date("2026-10-31T03:00:00Z"),
      to: new Date("2026-11-02T03:00:00Z"),
    });
  });
});

describe("isCalendarDate", () => {
  it("accepts only days that exist", () => {
    expect(["2026-10-07", "2028-02-29"].every(isCalendarDate)).toBe(true);
    expect(["2026-02-30", "2026-13-01", "2026-1-1", "07/10/2026", ""].some(isCalendarDate)).toBe(
      false,
    );
  });
});
