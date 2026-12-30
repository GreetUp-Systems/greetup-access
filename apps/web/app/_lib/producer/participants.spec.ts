import type { Participant, Participants } from "../api/participants";
import {
  everyone,
  exportColumns,
  exportSummary,
  foundParts,
  initialOf,
  newlyEntered,
  participantsFilter,
  participantsSummary,
  withReading,
} from "./participants";

const person = (ticketId: string, checkedInAt: string | null = null): Participant => ({
  ticketId,
  code: "AX-0001",
  ticketType: "Pista",
  holderName: "Marina Alves",
  email: "marina@example.com",
  documentMasked: null,
  purchasedAt: "2026-12-18T17:02:00.000Z",
  checkedInAt,
});

const reading = (items: Participant[], change: Partial<Participants> = {}): Participants => ({
  door: "open",
  total: 48,
  ticketTypes: [
    { id: "pista", name: "Pista", sold: 36 },
    { id: "camarote", name: "Camarote", sold: 12 },
  ],
  counts: { all: 48, entered: 16 },
  items,
  nextCursor: null,
  ...change,
});

const at = "2026-12-29T02:02:00.000Z";

describe("participantsFilter", () => {
  it("sends only what was chosen", () => {
    expect(participantsFilter(everyone, "open")).toEqual({});
    expect(
      participantsFilter({ query: "  ana ", entry: "entered", ticketTypeId: "pista" }, "open"),
    ).toEqual({ query: "ana", entry: "entered", ticketTypeId: "pista" });
  });

  it("has no entry to filter before the door opens, nor in a cancelled event", () => {
    const choice = { ...everyone, entry: "not_entered" as const };
    expect(participantsFilter(choice, "not_open")).toEqual({});
    expect(participantsFilter(choice, null)).toEqual({});
    expect(participantsFilter(choice, "closed")).toEqual({ entry: "not_entered" });
  });
});

describe("foundParts", () => {
  const found = (text: string, query: string) =>
    foundParts(text, query)
      .filter((part) => part.found)
      .map((part) => part.text);

  it("marks the words whatever the accents and the order, and keeps the text whole", () => {
    expect(found("Érica Conceição", "conceicao eri")).toEqual(["Éri", "Conceição"]);
    expect(
      foundParts("Érica Conceição", "conceicao eri")
        .map((part) => part.text)
        .join(""),
    ).toBe("Érica Conceição");
    expect(found("AX-0074", "74")).toEqual(["74"]);
    expect(found("Ana Santana", "ana")).toEqual(["Ana", "ana"]);
    expect(found("Marina Alves", "zz")).toEqual([]);
  });
});

it("puts who has no holder under #", () => {
  expect(initialOf({ holderName: "Érica Santana" })).toBe("E");
  expect(initialOf({ holderName: null })).toBe("#");
});

it("says how many were sold and when it is", () => {
  const now = new Date("2026-12-29T15:00:00.000Z");
  const tonight = "2026-12-30T02:00:00.000Z";
  expect(participantsSummary(48, tonight, now)).toBe("48 ingressos vendidos · Hoje, 23h");
  expect(participantsSummary(1, tonight, now)).toBe("1 ingresso vendido · Hoje, 23h");
  expect(participantsSummary(0, tonight, now)).toBe("Nenhum ingresso vendido · Hoje, 23h");
});

describe("exportSummary", () => {
  it("counts what goes in the file, and says what was left out", () => {
    expect(exportSummary(everyone, reading([]))).toEqual({ count: 48, text: "48 participantes" });
    expect(
      exportSummary({ query: "ana", entry: "not_entered", ticketTypeId: "pista" }, reading([])),
    ).toEqual({
      count: 32,
      text: "32 participantes, só quem não entrou, só Pista, busca “ana”",
    });
    expect(
      exportSummary({ ...everyone, entry: "not_entered" }, reading([], { door: "closed" })).text,
    ).toBe("32 participantes, só quem não veio");
    expect(
      exportSummary({ ...everyone, entry: "entered" }, reading([], { door: "not_open" })).count,
    ).toBe(48);
  });

  it("speaks of the CPF only when the event asks for it", () => {
    expect(exportColumns(true)).toContain("CPF com parte oculta");
    expect(exportColumns(false)).not.toContain("CPF");
  });
});

describe("a new reading of the list", () => {
  it("replaces the beginning and keeps the rest that was already read", () => {
    const before = reading([person("a"), person("b"), person("c")], { nextCursor: "after-c" });
    const after = withReading(before, reading([person("a", at), person("new")]));
    expect(after.items.map(({ ticketId }) => ticketId)).toEqual(["a", "new", "c"]);
    expect(after.nextCursor).toBe("after-c");
  });

  it("tells who went in meanwhile, and not who was already in or is new in the list", () => {
    const before = reading([person("a"), person("b", at)]);
    const after = reading([person("a", at), person("b", at), person("c", at)]);
    expect(newlyEntered(before, after)).toEqual(["a"]);
    expect(newlyEntered(null, after)).toEqual([]);
  });
});
