import { ApiError } from "../api/client";
import { looksLikeTicket, RepeatGuard, scanFailure, scanMessage, typedCode } from "./scan";

const ticket = { code: "AX-0042", ticketType: "Pista" };
const checkedInAt = "2026-10-13T00:37:00.000Z";

describe("looksLikeTicket", () => {
  const token = `AT1.${"a1".repeat(16)}.${"A".repeat(43)}`;

  it("knows a ticket's code from any other", () => {
    expect(looksLikeTicket(token)).toBe(true);
    for (const other of ["", "https://example.com", `${token}x`, token.toUpperCase()]) {
      expect(looksLikeTicket(other)).toBe(false);
    }
  });
});

describe("scanFailure", () => {
  const conflict = (code: string, body: object) => new ApiError(409, code, "", body);

  it("tells a closed door from a missing connection", () => {
    expect(scanFailure(conflict("door_closed", { closesAt: checkedInAt }))).toEqual({
      result: "closed",
      reason: "closed",
      at: checkedInAt,
    });
    expect(scanFailure(conflict("door_not_open", { opensAt: checkedInAt }))).toEqual({
      result: "closed",
      reason: "not_open",
      at: checkedInAt,
    });
    expect(scanFailure(conflict("event_without_door", {}))).toMatchObject({ result: "closed" });
    for (const error of [
      new ApiError(0, "network_error", "", null),
      new ApiError(503, "unavailable", "", null),
      new Error("reading_timeout"),
    ]) {
      expect(scanFailure(error)).toEqual({ result: "offline" });
    }
  });
});

describe("scanMessage", () => {
  it.each([
    [
      { result: "admitted", ticket, checkedInAt, entered: 1 },
      "Entrada liberada",
      "Ingresso válido",
    ],
    [{ result: "already_used", ticket, checkedInAt }, "Já utilizado", "Este ingresso já entrou"],
    [
      { result: "other_event", ticket, eventName: "Noite de Jazz" },
      "Outro evento",
      "Este ingresso é de Noite de Jazz",
    ],
    [{ result: "invalid" }, "Ingresso inválido", "Este código não vale nesta entrada"],
    [{ result: "offline" }, "Sem conexão", "Não deu para conferir este ingresso"],
    [
      { result: "closed", reason: "closed", at: "2026-10-13T12:00:00.000Z" },
      "Porta fechada",
      "A entrada fechou às 9h",
    ],
    [
      { result: "closed", reason: "not_open", at: "2026-10-12T12:00:00.000Z" },
      "Porta fechada",
      "A entrada abre às 9h",
    ],
    [
      { result: "closed", reason: "no_door", at: null },
      "Porta fechada",
      "Este evento não está recebendo ninguém",
    ],
  ] as const)("%j", (outcome, title, description) => {
    expect(scanMessage(outcome)).toMatchObject({ title, description });
  });

  it("says when a used ticket went in", () => {
    expect(scanMessage({ result: "already_used", ticket, checkedInAt }).note).toBe(
      "Usado às 21:37",
    );
  });
});

describe("RepeatGuard", () => {
  it("reads a code again only after it leaves the viewfinder", () => {
    const guard = new RepeatGuard();
    expect(guard.accepts("a", 0)).toBe(true);
    expect(guard.accepts("a", 500)).toBe(false);
    // Still there while the result was on the screen.
    guard.resume(3_000);
    expect(guard.accepts("a", 3_100)).toBe(false);
    expect(guard.accepts("a", 4_500)).toBe(false);
    expect(guard.accepts("a", 6_000)).toBe(true);
    expect(guard.accepts("b", 6_100)).toBe(true);
  });
});

describe("typedCode", () => {
  it.each([
    ["42", "AX-0042"],
    ["0042", "AX-0042"],
    ["12345", "AX-12345"],
    ["0", "AX-0000"],
  ])("%s → %s", (digits, code) => {
    expect(typedCode(digits)).toBe(code);
  });
});
