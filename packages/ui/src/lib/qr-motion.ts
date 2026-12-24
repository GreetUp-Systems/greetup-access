/** A dark module of a QR Code: its place, and how far from the center it is, from 0 to 1. */
export interface QrModule {
  column: number;
  row: number;
  distance: number;
}

/** The dark modules of a code of `size` × `size`. */
export function qrModules(size: number, isDark: (row: number, column: number) => boolean) {
  const center = (size - 1) / 2;
  const farthest = Math.hypot(center, center);
  const modules: QrModule[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (isDark(row, column)) {
        const distance = Math.hypot(column - center, row - center) / farthest;
        modules.push({ column, row, distance });
      }
    }
  }
  return modules;
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * How big a module is at a moment (0 to 1) of the code's movement: opening, it grows from the center
 * outwards; closing, the edges go first and everything meets at the center.
 */
export function moduleScale(
  direction: "open" | "close",
  progress: number,
  distance: number,
): number {
  if (direction === "open") {
    return 1 - Math.pow(1 - clamp(progress * 1.9 - distance * 0.9), 3);
  }
  const gone = clamp(progress * 1.5 - (1 - distance) * 0.5);
  return 1 - (gone < 0.5 ? 4 * gone ** 3 : 1 - Math.pow(-2 * gone + 2, 3) / 2);
}
