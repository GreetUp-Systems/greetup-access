import { doorState, eventDoor } from "./event-door";

const startsAt = new Date("2026-10-12T21:00:00.000Z");
const endsAt = new Date("2026-10-13T03:00:00.000Z");

describe("event door", () => {
  it("opens 12 hours before the start and closes 12 hours after the end", () => {
    expect(eventDoor({ status: "PUBLISHED", startsAt, endsAt })).toEqual({
      opensAt: new Date("2026-10-12T09:00:00.000Z"),
      closesAt: new Date("2026-10-13T15:00:00.000Z"),
    });
  });

  it("closes 24 hours after the start when the event has no end", () => {
    expect(eventDoor({ status: "PUBLISHED", startsAt, endsAt: null })?.closesAt).toEqual(
      new Date("2026-10-13T21:00:00.000Z"),
    );
  });

  it.each(["DRAFT", "CANCELLED"] as const)("does not exist for a %s event", (status) => {
    expect(eventDoor({ status, startsAt, endsAt })).toBeNull();
  });

  it.each([
    ["2026-10-12T08:59:59.999Z", "not_open"],
    ["2026-10-12T09:00:00.000Z", "open"],
    ["2026-10-13T14:59:59.999Z", "open"],
    ["2026-10-13T15:00:00.000Z", "closed"],
  ] as const)("at %s is %s", (now, state) => {
    const door = eventDoor({ status: "PUBLISHED", startsAt, endsAt })!;
    expect(doorState(door, new Date(now))).toBe(state);
  });
});
