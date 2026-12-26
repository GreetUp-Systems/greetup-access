import { emptySchedule } from "./event-schedule";
import {
  addDays,
  chooseDay,
  chooseTime,
  dayField,
  daysBetween,
  daysLeftText,
  durationText,
  endFollowsTimes,
  fieldDay,
  shortDay,
  timeOptions,
  todayInBrasilia,
  withoutEnd,
} from "./event-when";

const day = (value: string): Date => fieldDay(value)!;
const start = { ...emptySchedule, startDate: "10/10/2026", startTime: "21:00" };

describe("the days of the calendar", () => {
  it("go to the form's fields and back", () => {
    expect(dayField(day("05/01/2027"))).toBe("05/01/2027");
    expect(fieldDay("")).toBeNull();
    expect(shortDay(day("10/10/2026"))).toBe("Sáb, 10 out");
    expect(dayField(addDays(day("31/12/2026"), 1))).toBe("01/01/2027");
    expect(daysBetween(day("26/12/2026"), day("16/01/2027"))).toBe(21);
  });

  it("start from today in Brasília, whatever the hour in UTC", () => {
    expect(dayField(todayInBrasilia(new Date("2026-10-06T02:00:00.000Z")))).toBe("05/10/2026");
  });

  it("offer every half an hour", () => {
    expect(timeOptions).toHaveLength(48);
    expect([timeOptions[0], timeOptions[1], timeOptions[47]]).toEqual(["00:00", "00:30", "23:30"]);
  });
});

describe("the end that follows the times (C3)", () => {
  it("falls on the next day when its time is not later than the start's", () => {
    expect(chooseTime(start, "end", "02:00")).toMatchObject({
      endDate: "11/10/2026",
      endTime: "02:00",
    });
    expect(chooseTime(start, "end", "21:00").endDate).toBe("11/10/2026");
    expect(chooseTime(start, "end", "23:30").endDate).toBe("10/10/2026");
  });

  it("is found again when a time changes", () => {
    const late = chooseTime(start, "end", "02:00");
    expect(chooseTime(late, "end", "23:00").endDate).toBe("10/10/2026");
    expect(chooseTime(late, "start", "01:00").endDate).toBe("10/10/2026");
  });

  it("waits for the day when only the times are there", () => {
    const times = chooseTime(chooseTime(emptySchedule, "start", "21:00"), "end", "02:00");
    expect(times.endDate).toBe("");
    expect(chooseDay(times, "start", day("10/10/2026"))).toMatchObject({
      startDate: "10/10/2026",
      endDate: "11/10/2026",
    });
  });

  it("stays on the day that was touched for it", () => {
    const festival = chooseDay(chooseTime(start, "end", "22:00"), "end", day("12/10/2026"));
    expect(festival.endDate).toBe("12/10/2026");
    expect(endFollowsTimes(festival)).toBe(false);
    expect(chooseTime(festival, "end", "23:00").endDate).toBe("12/10/2026");
  });

  it("goes along when the start changes its day", () => {
    const party = chooseTime(start, "end", "02:00");
    expect(chooseDay(party, "start", day("17/10/2026"))).toMatchObject({
      startDate: "17/10/2026",
      endDate: "18/10/2026",
    });
  });

  it("is taken out with its day and its time", () => {
    expect(withoutEnd(chooseTime(start, "end", "02:00"))).toEqual(start);
  });
});

describe("the notes under the calendar", () => {
  it("say how long an event of less than a day takes", () => {
    expect(durationText(chooseTime(start, "end", "02:00"))).toBe("Dura 5 h");
    expect(durationText(chooseTime(start, "end", "01:45"))).toBe("Dura 4 h 45 min");
    expect(durationText(chooseTime(start, "end", "21:30"))).toBe("Dura 30 min");
    expect(durationText(start)).toBeNull();
    expect(durationText(chooseTime(start, "end", "21:00"))).toBeNull();
  });

  it("say how far the event is", () => {
    const now = new Date("2026-10-05T12:00:00.000Z");
    expect(daysLeftText(day("12/10/2026"), now)).toBe("Faltam 7 dias");
    expect(daysLeftText(day("06/10/2026"), now)).toBe("É amanhã");
    expect(daysLeftText(day("05/10/2026"), now)).toBe("É hoje");
    expect(daysLeftText(day("04/10/2026"), now)).toBeNull();
    expect(daysLeftText(null, now)).toBeNull();
  });
});
