import { parseTicketCode, ticketCode } from "./ticket-code";

describe("ticket code", () => {
  it.each([
    [0, "AX-0000"],
    [42, "AX-0042"],
    [12_345, "AX-12345"],
  ])("writes and reads back the token %d", (tokenId, code) => {
    expect(ticketCode(tokenId)).toBe(code);
    expect(parseTicketCode(code)).toBe(tokenId);
  });

  it("accepts what a person types", () => {
    expect(parseTicketCode(" ax-0042 ")).toBe(42);
  });

  it.each(["", "0042", "AX-42", "AX-00042", "AX-", "AX-00a2", "AX-9999999999", "AX-0042x"])(
    "refuses %p",
    (code) => {
      expect(parseTicketCode(code)).toBeNull();
    },
  );
});
