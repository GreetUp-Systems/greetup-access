import type { TicketView } from "../api/tickets";
import {
  backHref,
  canChangeHolder,
  countdown,
  dateAndCity,
  enteredAt,
  eventDetail,
  eventMoment,
  groupByEvent,
  sharedTicketType,
  splitByTab,
  ticketCode,
  ticketCount,
  ticketPosition,
  ticketsHeading,
  ticketState,
  ticketsTab,
  ticketTypes,
  upcomingCount,
  venueAndCity,
} from "./tickets";

// Wednesday, 07/10/2026, 10h in Brasília.
const now = new Date("2026-10-07T13:00:00.000Z");

type EventOverrides = Partial<TicketView["event"]>;

function event(id: string, overrides: EventOverrides = {}): TicketView["event"] {
  return {
    id,
    slug: id,
    name: `Evento ${id}`,
    status: "published",
    startsAt: "2026-10-12T00:00:00.000Z",
    endsAt: null,
    venueName: "Casa Fluida",
    address: "Rua Augusta, 1200",
    coverUrl: null,
    city: { code: 3550308, name: "São Paulo", uf: "SP" },
    requiresHolderDocument: false,
    ...overrides,
  };
}

let sequence = 0;

function ticket(
  ev: TicketView["event"],
  overrides: Partial<Omit<TicketView, "event">> = {},
): TicketView {
  sequence += 1;
  return {
    id: `t${sequence}`,
    status: "issued",
    code: `AX-${String(sequence).padStart(4, "0")}`,
    event: ev,
    ticketType: { id: "pista", name: "Pista" },
    checkedInAt: null,
    holderName: "Marina Alves",
    purchaseId: "p1",
    issuedAt: "2026-10-01T12:00:00.000Z",
    onchain: null,
    ...overrides,
  };
}

describe("ticketsTab", () => {
  it("opens Anteriores only for ?aba=anteriores and Próximos for anything else", () => {
    expect(ticketsTab("anteriores")).toBe("past");
    expect(ticketsTab(undefined)).toBe("upcoming");
    expect(ticketsTab("proximos")).toBe("upcoming");
    expect(ticketsTab("ANTERIORES")).toBe("upcoming");
    expect(ticketsTab(["anteriores", "x"])).toBe("upcoming");
  });
});

describe("splitByTab", () => {
  const soon = event("soon", { startsAt: "2026-10-09T23:00:00.000Z" });
  const later = event("later", { startsAt: "2026-11-05T23:00:00.000Z" });
  const running = event("running", {
    startsAt: "2026-10-07T12:00:00.000Z",
    endsAt: "2026-10-07T20:00:00.000Z",
  });
  const startedNoEnd = event("started", { startsAt: "2026-10-07T12:59:00.000Z" });
  const ended = event("ended", {
    startsAt: "2026-09-01T22:00:00.000Z",
    endsAt: "2026-09-02T03:00:00.000Z",
  });
  const older = event("older", { startsAt: "2026-05-09T22:00:00.000Z" });
  const cancelledFuture = event("cancelled", {
    status: "cancelled",
    startsAt: "2026-12-01T22:00:00.000Z",
  });
  const draft = event("draft", { status: "draft", startsAt: "2026-12-10T22:00:00.000Z" });

  const groups = groupByEvent(
    [later, older, soon, cancelledFuture, ended, running, startedNoEnd, draft].map((ev) =>
      ticket(ev),
    ),
  );
  const tabs = splitByTab(groups, now);
  const ids = (list: typeof tabs.upcoming) => list.map((group) => group.event.id);

  it("keeps upcoming and running events in Próximos, from the soonest", () => {
    expect(ids(tabs.upcoming)).toEqual(["running", "soon", "later", "draft"]);
  });

  it("puts cancelled, ended and started-without-an-end events in Anteriores, latest first", () => {
    expect(ids(tabs.past)).toEqual(["cancelled", "started", "ended", "older"]);
  });
});

describe("groupByEvent", () => {
  it("groups by event, not by neighbours, even with the same start", () => {
    const a = event("a", { startsAt: "2026-10-12T00:00:00.000Z" });
    const b = event("b", { startsAt: "2026-10-12T00:00:00.000Z" });
    const groups = groupByEvent([ticket(a), ticket(b), ticket(a)]);
    expect(groups.map((group) => [group.event.id, group.tickets.length])).toEqual([
      ["a", 2],
      ["b", 1],
    ]);
  });

  it("orders each event's tickets by issuance, the ones being issued last", () => {
    const ev = event("e");
    const pending = ticket(ev, { status: "pending_mint", code: null, issuedAt: null });
    const second = ticket(ev, { issuedAt: "2026-10-02T12:00:00.000Z" });
    const first = ticket(ev, { issuedAt: "2026-10-01T12:00:00.000Z" });
    const [group] = groupByEvent([pending, second, first]);
    expect(group?.tickets.map((t) => t.id)).toEqual([first.id, second.id, pending.id]);
  });

  it("keeps the API order between tickets still being issued", () => {
    const ev = event("e");
    const a = ticket(ev, { status: "pending_mint", code: null, issuedAt: null });
    const b = ticket(ev, { status: "pending_mint", code: null, issuedAt: null });
    expect(groupByEvent([a, b])[0]?.tickets.map((t) => t.id)).toEqual([a.id, b.id]);
  });
});

describe("counts and the type badge", () => {
  it("counts in Portuguese", () => {
    expect(ticketCount(1)).toBe("1 ingresso");
    expect(ticketCount(3)).toBe("3 ingressos");
  });

  it("shows the type only when every ticket shares it, compared by type and not by name", () => {
    const ev = event("e");
    const pista = ticket(ev);
    const vip = ticket(ev, { ticketType: { id: "vip", name: "VIP" } });
    const otherPista = ticket(ev, { ticketType: { id: "pista-2", name: "Pista" } });
    expect(sharedTicketType([pista, ticket(ev)])).toBe("Pista");
    expect(sharedTicketType([pista, vip])).toBeNull();
    expect(sharedTicketType([pista, otherPista])).toBeNull();
    expect(sharedTicketType([])).toBeNull();
    expect(ticketTypes([pista])).toBe("Pista");
    expect(ticketTypes([pista, vip, ticket(ev)])).toBe("2 tipos");
  });
});

describe("countdown", () => {
  it("counts calendar days in Brasília and says Agora while the event runs", () => {
    expect(countdown(event("e", { startsAt: "2026-10-12T00:00:00.000Z" }), now)).toBe("Em 4 dias");
    expect(countdown(event("e", { startsAt: "2026-10-09T03:00:00.000Z" }), now)).toBe("Em 2 dias");
    expect(countdown(event("e", { startsAt: "2026-10-09T02:59:00.000Z" }), now)).toBe("Amanhã");
    expect(countdown(event("e", { startsAt: "2026-10-08T23:00:00.000Z" }), now)).toBe("Amanhã");
    expect(countdown(event("e", { startsAt: "2026-10-07T23:00:00.000Z" }), now)).toBe("Hoje");
    expect(
      countdown(
        event("e", { startsAt: "2026-10-06T22:00:00.000Z", endsAt: "2026-10-08T03:00:00.000Z" }),
        now,
      ),
    ).toBe("Agora");
  });

  it("turns at midnight in Brasília, not in UTC", () => {
    // 23h30 in Brasília; the event starts at 0h30 of the next day (03h30 UTC).
    const lateNight = new Date("2026-10-08T02:30:00.000Z");
    expect(countdown(event("e", { startsAt: "2026-10-08T03:30:00.000Z" }), lateNight)).toBe(
      "Amanhã",
    );
    // 23h of the 8th in Brasília is already the 9th in UTC.
    expect(countdown(event("e", { startsAt: "2026-10-09T02:00:00.000Z" }), now)).toBe("Amanhã");
  });
});

describe("eventMoment", () => {
  const at = (startsAt: string, overrides: EventOverrides = {}) =>
    eventMoment(event("e", { startsAt, ...overrides }), now);

  it("counts the days until the day of the event", () => {
    expect(at("2026-10-12T00:00:00.000Z")).toEqual({ moment: "ahead", when: "Em 4 dias" });
    expect(at("2026-10-08T23:00:00.000Z")).toEqual({ moment: "ahead", when: "Amanhã" });
  });

  it("on the day, says how long is left, by the minute", () => {
    const left = (startsAt: string) => at(startsAt).when;
    expect(at("2026-10-07T16:20:00.000Z")).toEqual({
      moment: "live",
      when: "Hoje, começa em 3 h 20 min",
    });
    expect(left("2026-10-07T16:00:00.000Z")).toBe("Hoje, começa em 3 h");
    expect(left("2026-10-07T13:20:00.000Z")).toBe("Hoje, começa em 20 min");
    // Never "0 min": the last minute still counts as one.
    expect(left("2026-10-07T13:00:05.000Z")).toBe("Hoje, começa em 1 min");
    expect(left("2026-10-07T13:59:30.000Z")).toBe("Hoje, começa em 1 h");
  });

  it("is happening from the start to the end, and over after it", () => {
    const started = "2026-10-07T13:00:00.000Z";
    expect(at(started, { endsAt: "2026-10-07T20:00:00.000Z" })).toEqual({
      moment: "live",
      when: "Acontecendo agora",
    });
    expect(at("2026-10-07T12:00:00.000Z", { endsAt: "2026-10-07T12:59:00.000Z" })).toEqual({
      moment: "past",
      when: "Já aconteceu",
    });
    // Without an end, an event that started is already Anterior (M2).
    expect(at("2026-10-07T12:59:00.000Z").moment).toBe("past");
  });

  it("a cancelled event is cancelled, ahead, on the day or behind", () => {
    for (const startsAt of [
      "2026-12-01T22:00:00.000Z",
      "2026-10-07T16:20:00.000Z",
      "2026-09-01T22:00:00.000Z",
    ]) {
      expect(at(startsAt, { status: "cancelled" })).toEqual({
        moment: "cancelled",
        when: "Evento cancelado",
      });
    }
  });
});

describe("upcomingCount", () => {
  it("counts the tickets of the events ahead, not the events", () => {
    const ahead = event("a");
    const cancelled = event("c", { status: "cancelled" });
    const past = event("p", { startsAt: "2026-09-01T22:00:00.000Z" });
    expect(
      upcomingCount([ticket(ahead), ticket(ahead), ticket(cancelled), ticket(past)], now),
    ).toBe(2);
    expect(upcomingCount([], now)).toBe(0);
  });
});

describe("states", () => {
  it("cancels the ticket of a cancelled event, issued or not", () => {
    const cancelled = event("c", { status: "cancelled", startsAt: "2026-12-01T22:00:00.000Z" });
    expect(ticketState(ticket(cancelled))).toBe("cancelled");
    expect(ticketState(ticket(cancelled, { status: "pending_mint", code: null }))).toBe(
      "cancelled",
    );
  });

  it("keeps the ticket of a past event valid", () => {
    const past = event("p", { startsAt: "2026-09-01T22:00:00.000Z" });
    expect(ticketState(ticket(past))).toBe("valid");
  });

  it("shows an upcoming ticket as issuing until it is issued", () => {
    const upcoming = event("u");
    expect(ticketState(ticket(upcoming, { status: "pending_mint", code: null }))).toBe("issuing");
    expect(ticketState(ticket(upcoming))).toBe("valid");
  });

  it("shows a ticket that went in as used, with the time in Brasília", () => {
    const used = ticket(event("u"), { status: "used", checkedInAt: "2026-10-13T00:42:00.000Z" });
    expect(ticketState(used)).toBe("used");
    expect(enteredAt(used)).toBe("Entrou às 21:42");
  });

  it("changes the holder only until the entry, of a ticket that has one", () => {
    const upcoming = event("u");
    expect(canChangeHolder(ticket(upcoming), now)).toBe(true);
    expect(canChangeHolder(ticket(upcoming, { status: "pending_mint" }), now)).toBe(true);
    expect(canChangeHolder(ticket(upcoming, { status: "used" }), now)).toBe(false);
    expect(canChangeHolder(ticket(upcoming, { holderName: null }), now)).toBe(false);
    expect(canChangeHolder(ticket(event("c", { status: "cancelled" })), now)).toBe(false);
    expect(canChangeHolder(ticket(event("p", { startsAt: "2026-09-01T22:00:00.000Z" })), now)).toBe(
      false,
    );
  });

  it("goes back to the event's tab", () => {
    expect(backHref(event("u"), now)).toBe("/me/tickets");
    expect(backHref(event("p", { startsAt: "2026-09-01T22:00:00.000Z" }), now)).toBe(
      "/me/tickets?aba=anteriores",
    );
    expect(backHref(event("c", { status: "cancelled" }), now)).toBe("/me/tickets?aba=anteriores");
  });
});

describe("place per surface", () => {
  const full = event("e", { startsAt: "2026-11-06T23:00:00.000Z" });

  it("writes each surface as the Figma does", () => {
    expect(venueAndCity(full)).toBe("Casa Fluida · São Paulo");
    expect(dateAndCity(full)).toBe("Sex, 6 nov · São Paulo");
    expect(eventDetail(full)).toBe("Sex, 6 de novembro, 20h · Casa Fluida, São Paulo");
  });

  it("leaves out what is missing", () => {
    const bare = event("e", {
      startsAt: "2026-11-06T23:00:00.000Z",
      venueName: null,
      address: null,
      city: null,
    });
    expect(venueAndCity(bare)).toBeNull();
    expect(dateAndCity(bare)).toBe("Sex, 6 nov");
    expect(eventDetail(bare)).toBe("Sex, 6 de novembro, 20h");
    const noCity = event("e", { city: null });
    expect(venueAndCity(noCity)).toBe("Casa Fluida");
  });
});

describe("opened ticket texts", () => {
  it("names the list and says which ticket is in view", () => {
    expect(ticketsHeading(1)).toBe("Seu ingresso");
    expect(ticketsHeading(3)).toBe("Seus 3 ingressos");
    expect(ticketPosition(0, 1)).toBe("Seu ingresso");
    expect(ticketPosition(1, 3)).toBe("Ingresso 2 de 3");
  });

  it("writes the code, with dots while the ticket is issued", () => {
    const ev = event("e");
    expect(ticketCode(ticket(ev, { code: "AX-0042" }))).toBe("AX-0042");
    expect(ticketCode(ticket(ev, { code: null, status: "pending_mint" }))).toBe("AX-····");
  });
});
