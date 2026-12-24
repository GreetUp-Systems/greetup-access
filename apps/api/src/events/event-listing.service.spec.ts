import { readCursor, writeCursor } from "./event-listing.service";

describe("the listing's cursor", () => {
  const position = {
    id: "0b9f0a52-4a5b-4f64-9f0f-0c1f2f3a4b5c",
    startsAt: new Date("2026-10-10T00:00:00.000Z"),
    recentTickets: 5,
  };

  it("comes back as it went, in text that fits an address", () => {
    const cursor = writeCursor(position);
    expect(cursor).toMatch(/^[\w-]+$/);
    expect(cursor.length).toBeLessThanOrEqual(200);
    expect(readCursor(cursor)).toEqual(position);
  });

  it("refuses anything else", () => {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    for (const cursor of [
      "",
      "abc",
      encode(null),
      encode({ id: "1", s: "2026-10-10T00:00:00.000Z", r: 0 }),
      encode({ id: position.id, s: "yesterday", r: 0 }),
      encode({ id: position.id, s: "2026-10-10T00:00:00.000Z", r: -1 }),
      encode({ id: position.id, s: "2026-10-10T00:00:00.000Z", r: 0, extra: true }),
    ]) {
      expect(readCursor(cursor)).toBeNull();
    }
  });
});
