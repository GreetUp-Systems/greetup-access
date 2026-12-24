import { solidGlass } from "./glass-level";

describe("solidGlass", () => {
  it("is for a device with 2 GB or less, when the browser tells", () => {
    expect([0.5, 1, 2].map(solidGlass)).toEqual([true, true, true]);
    expect([4, 8].map(solidGlass)).toEqual([false, false]);
    expect(solidGlass(undefined)).toBe(false);
  });
});
