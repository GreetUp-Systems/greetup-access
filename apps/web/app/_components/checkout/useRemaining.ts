"use client";

import { useEffect, useState } from "react";

const secondsTo = (until: string): number => Math.max(0, (Date.parse(until) - Date.now()) / 1_000);

/** The seconds until `until`, counting down; null when there is nothing to wait for. */
export function useRemaining(until: string | null): number | null {
  const [seconds, setSeconds] = useState(() => (until === null ? null : secondsTo(until)));

  useEffect(() => {
    if (until === null) {
      setSeconds(null);
      return;
    }
    const tick = (): void => setSeconds(secondsTo(until));
    tick();
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
  }, [until]);

  return seconds;
}
