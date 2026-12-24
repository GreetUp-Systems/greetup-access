import { lensOffset } from "./glass-lens";

describe("lensOffset", () => {
  const at = (x: number, y: number) => lensOffset(x, y, 328, 72, 24);

  it("looks towards the middle at the edges, and bends nothing in the middle", () => {
    expect(at(164, 36)).toEqual([0, 0]);
    expect(at(0.5, 36)[0]).toBeGreaterThan(0.9);
    expect(at(327.5, 36)[0]).toBeLessThan(-0.9);
    expect(at(164, 0.5)[1]).toBeGreaterThan(0.9);
    expect(at(164, 71.5)[1]).toBeLessThan(-0.9);
  });

  it("bends less the further it is from the edge", () => {
    expect(at(164, 2)[1]).toBeGreaterThan(at(164, 12)[1]);
    expect(at(164, 12)[1]).toBeGreaterThan(0);
  });

  it("follows the round corner, and leaves what is out of it alone", () => {
    const [x, y] = at(8, 8);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeCloseTo(x);
    expect(at(1, 1)).toEqual([0, 0]);
  });
});
