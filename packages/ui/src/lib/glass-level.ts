/** The least memory, in GB, for a blur recalculated at each frame of the scroll. */
const leastMemory = 4;

/**
 * Whether the glass is drawn solid (SPEC-018 B7). Only Chromium tells the memory, rounded down to
 * 0.5, 1, 2, 4 or 8; a browser that does not tell keeps the glass.
 */
export function solidGlass(deviceMemory: number | undefined): boolean {
  return deviceMemory !== undefined && deviceMemory < leastMemory;
}

export function deviceMemory(): number | undefined {
  return (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
}
