/** How far from the edge the glass bends what passes behind it, and by how much, in pixels. */
const bezel = 30;
export const lensScale = 48;

/**
 * Where a point of the glass takes its image from, as a fraction (-1 to 1) of half `lensScale` in x
 * and y: at the edge it looks towards the middle, like a thick rim of glass, and from the bezel
 * inwards it does not bend at all.
 */
export function lensOffset(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): [number, number] {
  const r = Math.min(radius, width / 2, height / 2);
  const depth = Math.min(bezel, Math.min(width, height) / 2);
  const px = x - width / 2;
  const py = y - height / 2;
  // How far the point is into the corner's square, on each axis.
  const cx = Math.abs(px) - (width / 2 - r);
  const cy = Math.abs(py) - (height / 2 - r);
  let distance: number;
  let nx = 0;
  let ny = 0;
  if (cx > 0 && cy > 0) {
    const length = Math.hypot(cx, cy);
    distance = r - length;
    nx = (cx / length) * Math.sign(px);
    ny = (cy / length) * Math.sign(py);
  } else if (cx > cy) {
    distance = r - cx;
    nx = Math.sign(px);
  } else {
    distance = r - cy;
    ny = Math.sign(py);
  }
  if (distance < 0 || distance >= depth) {
    return [0, 0];
  }
  const force = Math.pow(1 - distance / depth, 1.8);
  return [-nx * force, -ny * force];
}

/** The offsets of a whole piece of glass as an image: red is x, green is y, 128 is no bend. */
export function lensMap(width: number, height: number, radius: number): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) {
    return null;
  }
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const [x, y] = lensOffset(column + 0.5, row + 0.5, width, height, radius);
      image.data.set([128 + x * 127, 128 + y * 127, 128, 255], (row * width + column) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
