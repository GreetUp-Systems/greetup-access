"use client";

import { useEffect, useRef, useState } from "react";

/** A wait shorter than this shows nothing; one that shows stays long enough to be seen. */
const delayMs = 200;
const minimumMs = 400;

/**
 * Whether to show that something is being waited for (docs/design/README.md, Movimento): only after
 * 200 ms, and for at least 400 ms, so a quick answer never blinks.
 */
export function useWaiting(active: boolean): boolean {
  const [shown, setShown] = useState(active);
  const shownAt = useRef(0);

  useEffect(() => {
    if (active === shown) {
      return;
    }
    const wait = active ? delayMs : shownAt.current + minimumMs - performance.now();
    const timer = setTimeout(
      () => {
        shownAt.current = performance.now();
        setShown(active);
      },
      Math.max(0, wait),
    );
    return () => clearTimeout(timer);
  }, [active, shown]);

  return shown;
}
