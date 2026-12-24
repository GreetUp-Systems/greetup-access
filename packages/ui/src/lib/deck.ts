// The deck of posters (Figma: Destaque da vitrine, 315:120): one in front and the next ones showing
// behind it. A position between two whole numbers is a deck being dragged or on its way.

/**
 * How far a poster is from the front, on a deck that goes around: 0 is the front, 1 the next one
 * behind it, and below 0 the one that is leaving.
 */
export function deckDistance(index: number, position: number, count: number): number {
  const around = (((index - position) % count) + count) % count;
  return around > count - 1.5 && around > count / 2 ? around - count : around;
}

/** The whole position a deck is at, from 0 to `count` - 1. */
export function deckIndex(position: number, count: number): number {
  return ((Math.round(position) % count) + count) % count;
}

/** The nearest way to `index` from `position`: forward or back, whichever is shorter. */
export function deckTarget(position: number, index: number, count: number): number {
  const from = Math.round(position);
  let steps = index - deckIndex(from, count);
  if (steps > count / 2) {
    steps -= count;
  } else if (steps < -count / 2) {
    steps += count;
  }
  return from + steps;
}

/**
 * Where a dragged deck settles: the poster nearest to where the hand was throwing it, one away at
 * most. `velocity` is in posters per second.
 */
export function deckRelease(start: number, position: number, velocity: number): number {
  const thrown = Math.round(position + velocity * 0.16);
  const from = Math.round(start);
  return Math.min(from + 1, Math.max(from - 1, thrown));
}

export interface SpringState {
  value: number;
  velocity: number;
}

const stiffness = 170;
const damping = 22;

/** One step of the spring that takes the deck to `target`; `seconds` is capped, for a slow frame. */
export function springStep(state: SpringState, target: number, seconds: number): SpringState {
  const time = Math.min(seconds, 0.032);
  const velocity =
    state.velocity + ((target - state.value) * stiffness - state.velocity * damping) * time;
  return { value: state.value + velocity * time, velocity };
}

export function springAtRest(state: SpringState, target: number): boolean {
  return Math.abs(target - state.value) < 0.001 && Math.abs(state.velocity) < 0.01;
}
