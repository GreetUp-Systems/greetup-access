/** Whether scenes may move: not on the server, and not for who asked the device for less motion. */
export function motionAllowed(): boolean {
  return (
    typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
