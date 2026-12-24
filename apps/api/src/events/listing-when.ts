import { salesDate } from "../producers/producer-sales.types";

/** The dates of the site's "Quando" filter (SPEC-016 §6), always in Brasília time. */
export const listingPresets = ["today", "tomorrow", "weekend", "week", "month"] as const;
export type ListingPreset = (typeof listingPresets)[number];

/** From the first instant to the first one after the range. */
export interface InstantRange {
  from: Date;
  to: Date;
}

const dayMs = 86_400_000;

/** YYYY-MM-DD plus some days, as a calendar date. */
function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs).toISOString().slice(0, 10);
}

// Brasília has had no daylight saving time since 2019, so its midnight is always 03:00 UTC.
const midnight = (date: string): Date => new Date(`${date}T00:00:00-03:00`);

/** Both days included. */
export function dayRange(first: string, last: string): InstantRange {
  return { from: midnight(first), to: midnight(addDays(last, 1)) };
}

/** Whether the text is a day that exists (2026-02-30 does not). */
export function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && calendarDateOf(value) === value;
}

function calendarDateOf(value: string): string | null {
  const instant = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(instant) ? null : new Date(instant).toISOString().slice(0, 10);
}

/**
 * Today; tomorrow; this weekend, Friday to Sunday (on Saturday and Sunday, from today); this week and
 * this month, from today to their last day. The week ends on Sunday.
 */
export function presetRange(preset: ListingPreset, now: Date): InstantRange {
  const today = salesDate(now);
  // Monday is 1 and Sunday 7.
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay() || 7;
  const sunday = addDays(today, 7 - weekday);
  switch (preset) {
    case "today":
      return dayRange(today, today);
    case "tomorrow":
      return dayRange(addDays(today, 1), addDays(today, 1));
    case "weekend":
      return dayRange(weekday >= 5 ? today : addDays(today, 5 - weekday), sunday);
    case "week":
      return dayRange(today, sunday);
    case "month": {
      const [year, month] = today.split("-").map(Number) as [number, number];
      return dayRange(today, new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10));
    }
  }
}
