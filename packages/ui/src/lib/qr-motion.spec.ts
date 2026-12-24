import { moduleScale, qrModules } from "./qr-motion";

describe("qrModules", () => {
  it("keeps the dark modules with their distance from the center", () => {
    const modules = qrModules(3, (row, column) => row === column);
    expect(modules).toEqual([
      { column: 0, row: 0, distance: 1 },
      { column: 1, row: 1, distance: 0 },
      { column: 2, row: 2, distance: 1 },
    ]);
  });
});

describe("moduleScale", () => {
  it("starts empty and ends whole when it opens, the center first", () => {
    for (const distance of [0, 0.5, 1]) {
      expect(moduleScale("open", 0, distance)).toBe(0);
      expect(moduleScale("open", 1, distance)).toBe(1);
    }
    expect(moduleScale("open", 0.4, 0)).toBeGreaterThan(moduleScale("open", 0.4, 1));
  });

  it("starts whole and ends empty when it closes, the edges first", () => {
    for (const distance of [0, 0.5, 1]) {
      expect(moduleScale("close", 0, distance)).toBe(1);
      expect(moduleScale("close", 1, distance)).toBe(0);
    }
    expect(moduleScale("close", 0.4, 1)).toBeLessThan(moduleScale("close", 0.4, 0));
  });
});
