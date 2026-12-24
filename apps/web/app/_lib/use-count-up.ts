"use client";

import { motionAllowed } from "@access/ui/lib/motion";
import { useEffect, useRef, useState } from "react";

// duration/cena, the time of a change the eye follows.
const durationMs = 760;

/** A number on its way to `value`, when it changes on the screen; the first one is just there. */
export function useCountUp(value: number): number {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    const show = (next: number): void => {
      shownRef.current = next;
      setShown(next);
    };
    if (from === value) {
      return;
    }
    if (!motionAllowed()) {
      show(value);
      return;
    }
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / durationMs);
      show(Math.round(from + (value - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return shown;
}
