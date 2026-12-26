import { BRASILIA_TIME_ZONE, parseClockTime, type ScheduleFields } from "./event-schedule";

// Quando (SPEC-015 §6, C3): the calendar and the strip of times fill the start or the end of an event.
// The calendar speaks in days of the browser (a Date at its midnight); the form keeps DD/MM/AAAA.

/** Which of the two the next touch fills. */
export type WhenTarget = "start" | "end";

/** Every half an hour of the day, "00:00" to "23:30". */
export const timeOptions: readonly string[] = Array.from(
  { length: 48 },
  (_, index) =>
    `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 === 0 ? "00" : "30"}`,
);

/** Where the strip rests before a time is chosen: when events usually start and end. */
export const restingTime: Record<WhenTarget, string> = { start: "19:00", end: "23:00" };

/** "12/10/2026" as a day of the calendar; null while there is none. */
export function fieldDay(value: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match === null ? null : new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
}

/** A day of the calendar as the form keeps it: "12/10/2026". */
export function dayField(day: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${pad(day.getDate())}/${pad(day.getMonth() + 1)}/${day.getFullYear()}`;
}

export function addDays(day: Date, days: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
}

/** The days from one to another of the calendar; daylight saving time does not count. */
export function daysBetween(from: Date, to: Date): number {
  const utc = (day: Date): number => Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

const brasiliaDayFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: BRASILIA_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Today in Brasília, whatever the browser's time zone. */
export function todayInBrasilia(now: Date): Date {
  return fieldDay(brasiliaDayFormat.format(now)) ?? now;
}

const minutesOf = (time: string): number | null => {
  const clock = parseClockTime(time);
  return clock === null ? null : clock.hour * 60 + clock.minute;
};

/** The day an event ends by its time alone: the one it starts, or the next when it is not later. */
function endDayByTime(startDate: string, startTime: string, endTime: string): string {
  const day = fieldDay(startDate);
  if (day === null) {
    return "";
  }
  const start = minutesOf(startTime);
  const end = minutesOf(endTime);
  return dayField(start !== null && end !== null && end <= start ? addDays(day, 1) : day);
}

/** Whether the end is where its time alone would put it, so that it still follows the times. */
export function endFollowsTimes(fields: ScheduleFields): boolean {
  return (
    fields.endDate === "" ||
    fields.endDate === endDayByTime(fields.startDate, fields.startTime, fields.endTime)
  );
}

/**
 * A day touched in the calendar. Starting on another day takes the end along, with the same distance;
 * a day touched for the end stays as it was touched.
 */
export function chooseDay(fields: ScheduleFields, target: WhenTarget, day: Date): ScheduleFields {
  if (target === "end") {
    return { ...fields, endDate: dayField(day) };
  }
  const startDate = dayField(day);
  const before = fieldDay(fields.startDate);
  const end = fieldDay(fields.endDate);
  if (end !== null && before !== null) {
    return { ...fields, startDate, endDate: dayField(addDays(day, daysBetween(before, end))) };
  }
  return {
    ...fields,
    startDate,
    endDate: fields.endTime === "" ? "" : endDayByTime(startDate, fields.startTime, fields.endTime),
  };
}

/** A time touched or typed. While the end follows the times, its day is found by them. */
export function chooseTime(
  fields: ScheduleFields,
  target: WhenTarget,
  time: string,
): ScheduleFields {
  const next = target === "start" ? { ...fields, startTime: time } : { ...fields, endTime: time };
  if (next.endTime === "" || !endFollowsTimes(fields)) {
    return next;
  }
  return { ...next, endDate: endDayByTime(next.startDate, next.startTime, next.endTime) };
}

/** "Tirar o término". */
export function withoutEnd(fields: ScheduleFields): ScheduleFields {
  return { ...fields, endDate: "", endTime: "" };
}

/** "Dura 5 h", "Dura 4 h 45 min": an event of less than a day; null for the others. */
export function durationText(fields: ScheduleFields): string | null {
  const startDay = fieldDay(fields.startDate);
  const endDay = fieldDay(fields.endDate);
  const start = minutesOf(fields.startTime);
  const end = minutesOf(fields.endTime);
  if (startDay === null || endDay === null || start === null || end === null) {
    return null;
  }
  const minutes = daysBetween(startDay, endDay) * 1440 + end - start;
  if (minutes <= 0 || minutes >= 1440) {
    return null;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `Dura ${[hours > 0 ? `${hours} h` : "", rest > 0 ? `${rest} min` : ""].filter(Boolean).join(" ")}`;
}

/** "Faltam 7 dias", "Falta 1 dia", "É hoje"; null for a day that is over. */
export function daysLeftText(day: Date | null, now: Date): string | null {
  if (day === null) {
    return null;
  }
  const days = daysBetween(todayInBrasilia(now), day);
  if (days < 0) {
    return null;
  }
  return days === 0 ? "É hoje" : days === 1 ? "É amanhã" : `Faltam ${days} dias`;
}

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
const months = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

/** "Seg, 12 out". */
export function shortDay(day: Date): string {
  return `${weekdays[day.getDay()]}, ${day.getDate()} ${months[day.getMonth()]}`;
}
