import type { EventEntry } from "../api/entry";
import type { ProducerEvent } from "../api/producer";
import {
  arrivedCodes,
  doorMoment,
  doorOpening,
  enteredPercent,
  entryChoice,
  entryRoute,
  eventWhenAndWhere,
  type EventWithDoor,
  receivingEvent,
  withAdmitted,
} from "./entry";

// Doors open 12 h before and close 12 h after, as the API answers them (SPEC-009 C2).
const hour = 3_600_000;
const event = (id: string, startsAt: string, status = "published"): ProducerEvent =>
  ({
    id,
    startsAt,
    status,
    venueName: "Casa Fluida",
    door:
      status === "published"
        ? {
            opensAt: new Date(Date.parse(startsAt) - 12 * hour).toISOString(),
            closesAt: new Date(Date.parse(startsAt) + 24 * hour).toISOString(),
          }
        : null,
  }) as ProducerEvent;

// 21h of October 12 in Brasília.
const tonight = event("tonight", "2026-10-13T00:00:00.000Z") as EventWithDoor;
const now = new Date("2026-10-13T00:42:00.000Z");

describe("entryRoute", () => {
  it.each([
    ["/producer/entry", { eventId: null, reading: false }],
    ["/producer/entry/", { eventId: null, reading: false }],
    ["/producer/entry/abc", { eventId: "abc", reading: false }],
    ["/producer/entry/abc/scan", { eventId: "abc", reading: true }],
  ])("%s", (path, route) => {
    expect(entryRoute(path)).toEqual(route);
  });
});

describe("doorMoment", () => {
  it.each([
    ["2026-10-12T11:59:59.000Z", "not_open"],
    ["2026-10-12T12:00:00.000Z", "open"],
    ["2026-10-13T23:59:59.000Z", "open"],
    ["2026-10-14T00:00:00.000Z", "closed"],
  ])("%s → %s", (at, moment) => {
    expect(doorMoment(tonight, new Date(at))).toBe(moment);
  });
});

describe("entryChoice", () => {
  const next = event("next", "2026-10-20T00:00:00.000Z");
  const later = event("later", "2026-10-28T00:00:00.000Z");
  const older = event("older", "2026-09-01T00:00:00.000Z");
  const last = event("last", "2026-10-01T00:00:00.000Z");
  const draft = event("draft", "2026-10-13T00:00:00.000Z", "draft");

  it("opens on the event with its door open", () => {
    expect(entryChoice([later, tonight, last, draft], now)).toEqual({
      kind: "event",
      event: tonight,
    });
  });

  it("asks which one when two are open, from the soonest", () => {
    const jazz = event("jazz", "2026-10-13T01:00:00.000Z");
    expect(entryChoice([jazz, tonight], now)).toEqual({ kind: "choose", events: [tonight, jazz] });
  });

  it("goes to the next to open, then to the last that closed, then to none", () => {
    expect(entryChoice([later, next, last], now)).toEqual({ kind: "event", event: next });
    expect(entryChoice([older, last, draft], now)).toEqual({ kind: "event", event: last });
    expect(entryChoice([draft], now)).toEqual({ kind: "none" });
  });
});

describe("the door's words", () => {
  it("says when and where", () => {
    expect(eventWhenAndWhere(tonight, now)).toBe("Hoje, 21h · Casa Fluida");
    expect(eventWhenAndWhere({ ...tonight, venueName: null }, now)).toBe("Hoje, 21h");
  });

  it("says when it opens, today or on another day", () => {
    expect(doorOpening(tonight, new Date("2026-10-12T10:00:00.000Z"))).toEqual({
      reading: "9h",
      caption: "a porta abre",
      sentence: "Você começa a ler os ingressos hoje às 9h, 12 horas antes do evento.",
    });
    expect(doorOpening(tonight, new Date("2026-10-01T10:00:00.000Z"))).toEqual({
      reading: "9h",
      caption: "abre em 12 out",
      sentence: "Você começa a ler os ingressos em 12 de outubro às 9h, 12 horas antes do evento.",
    });
  });
});

describe("receivingEvent", () => {
  const until = (base: ProducerEvent, endsAt: string | null) => ({ ...base, endsAt });
  const open = until(tonight, null);

  it("is the one with its door open, the first to start among them", () => {
    const jazz = until(event("jazz", "2026-10-13T01:00:00.000Z"), null);
    const next = until(event("next", "2026-10-20T00:00:00.000Z"), null);
    expect(receivingEvent([next, jazz, open], now)).toBe(open);
    expect(receivingEvent([next], now)).toBeNull();
  });

  it("gives way once the event ended, even with the door still open", () => {
    expect(receivingEvent([until(tonight, "2026-10-13T04:00:00.000Z")], now)).not.toBeNull();
    expect(receivingEvent([until(tonight, "2026-10-13T00:30:00.000Z")], now)).toBeNull();
  });
});

describe("who went in", () => {
  const entry: EventEntry = {
    sold: 3,
    entered: 1,
    ticketTypes: [
      { id: "1", name: "Pista", sold: 2, entered: 1 },
      { id: "2", name: "Camarote", sold: 1, entered: 0 },
    ],
    firstEntryAt: "2026-10-13T00:10:00.000Z",
    lastEntryAt: "2026-10-13T00:10:00.000Z",
    recent: [
      {
        code: "AX-0001",
        ticketType: "Pista",
        holderName: null,
        checkedInAt: "2026-10-13T00:10:00.000Z",
      },
    ],
  };
  const admitted = {
    ticket: {
      code: "AX-0002",
      ticketType: "Camarote",
      holderName: "Marina Alves",
      holderDocumentMasked: null,
    },
    checkedInAt: now.toISOString(),
    entered: 2,
  };

  it("counts a ticket just let in, once", () => {
    const after = withAdmitted(entry, admitted);
    expect(after).toMatchObject({ entered: 2, lastEntryAt: admitted.checkedInAt });
    expect(after.ticketTypes.map((type) => type.entered)).toEqual([1, 1]);
    expect(after.recent.map((row) => row.code)).toEqual(["AX-0002", "AX-0001"]);
    expect(after.recent[0]?.holderName).toBe("Marina Alves");
    expect(withAdmitted(after, admitted)).toBe(after);
    expect(arrivedCodes(entry, after)).toEqual(["AX-0002"]);
    expect(arrivedCodes(null, after)).toEqual([]);
  });

  it("measures the door without dividing by nothing", () => {
    expect(enteredPercent({ sold: 0, entered: 0 })).toBe(0);
    expect(enteredPercent({ sold: 4, entered: 1 })).toBe(25);
  });
});
