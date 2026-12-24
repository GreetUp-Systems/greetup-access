import type { PointerEvent } from "react";

/**
 * Leans a poster to the mouse and puts the light under it (styles/showcase.css): to the element
 * itself, or to the `poster` inside it. Only values for CSS to read, so nothing renders again.
 */
export function leanToPointer(event: PointerEvent<HTMLElement>): void {
  if (event.pointerType !== "mouse") {
    return;
  }
  const poster = event.currentTarget.querySelector<HTMLElement>("[data-lean]");
  if (poster === null) {
    return;
  }
  const box = poster.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  poster.style.setProperty("--shine-x", `${x * 100}%`);
  poster.style.setProperty("--shine-y", `${y * 100}%`);
  poster.style.setProperty("--lean-y", `${(x - 0.5) * 7}deg`);
  poster.style.setProperty("--lean-x", `${(0.5 - y) * 6}deg`);
}
