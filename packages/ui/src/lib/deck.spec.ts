import {
  deckDistance,
  deckIndex,
  deckRelease,
  deckTarget,
  springAtRest,
  type SpringState,
  springStep,
} from "./deck";

describe("deckDistance", () => {
  it("puts the current poster in front and the next ones behind, going around", () => {
    expect([0, 1, 2, 3, 4].map((index) => deckDistance(index, 0, 5))).toEqual([0, 1, 2, 3, -1]);
    expect([0, 1, 2, 3, 4].map((index) => deckDistance(index, 4, 5))).toEqual([1, 2, 3, -1, 0]);
  });

  it("follows a drag: the front leaves while the next comes", () => {
    expect(deckDistance(0, 0.4, 5)).toBeCloseTo(-0.4);
    expect(deckDistance(1, 0.4, 5)).toBeCloseTo(0.6);
    expect(deckDistance(4, -0.4, 5)).toBeCloseTo(-0.6);
  });

  it("holds with one and two posters", () => {
    expect(deckDistance(0, 0, 1)).toBe(0);
    expect([0, 1].map((index) => deckDistance(index, 0, 2))).toEqual([0, 1]);
    expect([0, 1].map((index) => deckDistance(index, 1, 2))).toEqual([1, 0]);
  });
});

describe("deckIndex and deckTarget", () => {
  it("knows the poster of any position", () => {
    expect([0, 4, 5, 7, -1, -6].map((position) => deckIndex(position, 5))).toEqual([
      0, 4, 0, 2, 4, 4,
    ]);
  });

  it("goes the shorter way", () => {
    expect(deckTarget(0, 4, 5)).toBe(-1);
    expect(deckTarget(0, 2, 5)).toBe(2);
    expect(deckTarget(7, 0, 5)).toBe(5);
    expect(deckTarget(9, 0, 5)).toBe(10);
  });
});

describe("deckRelease", () => {
  it("goes back from a short drag and on from half the way", () => {
    expect(deckRelease(2, 2.3, 0)).toBe(2);
    expect(deckRelease(2, 2.6, 0)).toBe(3);
  });

  it("follows a flick, one poster at most", () => {
    expect(deckRelease(2, 2.1, 4)).toBe(3);
    expect(deckRelease(2, 1.9, -4)).toBe(1);
    expect(deckRelease(2, 2.9, 20)).toBe(3);
  });
});

describe("springStep", () => {
  it("reaches the target and rests, passing it only a little", () => {
    let state: SpringState = { value: 0, velocity: 0 };
    let highest = 0;
    let frames = 0;
    while (!springAtRest(state, 1) && frames < 240) {
      state = springStep(state, 1, 1 / 60);
      highest = Math.max(highest, state.value);
      frames += 1;
    }
    expect(frames).toBeLessThan(120);
    expect(highest).toBeGreaterThan(1);
    expect(highest).toBeLessThan(1.1);
  });

  it("does not blow up after a pause of the page", () => {
    const state = springStep({ value: 0, velocity: 0 }, 1, 5);
    expect(state.value).toBeLessThan(1);
  });
});
