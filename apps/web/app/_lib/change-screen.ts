import { flushSync } from "react-dom";

/**
 * Changes the screen inside a view transition, which carries the named pieces from one state to the
 * next (packages/ui, motion.css). Without them in the browser, the screen changes at once.
 */
export function changeScreen(change: () => void): void {
  if (typeof document.startViewTransition !== "function") {
    change();
    return;
  }
  const transition = document.startViewTransition(() => flushSync(change));
  // Skipped (a hidden tab, another change right after): the screen has changed all the same.
  transition.ready.catch(() => undefined);
}
