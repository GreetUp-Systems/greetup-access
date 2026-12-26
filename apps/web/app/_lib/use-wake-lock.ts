"use client";

import { useEffect, useState } from "react";

/**
 * Keeps the screen on while `active`, and says whether it does. A browser without it, or that refuses
 * it (battery saver), just goes on; the lock is lost when the page leaves the view, and asked for again
 * when it comes back.
 */
export function useWakeLock(active: boolean): boolean {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) {
      return;
    }
    let over = false;
    let lock: WakeLockSentinel | null = null;
    const ask = async (): Promise<void> => {
      try {
        const granted = await navigator.wakeLock.request("screen");
        if (over) {
          void granted.release();
          return;
        }
        lock = granted;
        granted.addEventListener("release", () => setHeld(false));
        setHeld(true);
      } catch {
        // The screen follows the phone's own time.
      }
    };
    const onVisibility = (): void => {
      if (document.visibilityState === "visible") {
        void ask();
      }
    };
    void ask();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void lock?.release();
      setHeld(false);
    };
  }, [active]);

  return held;
}
