"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { nextScene, type PurchaseScene, sceneMinimumMs } from "../../_lib/checkout";

// A short touch where the browser offers it: the payment received and the ticket ready.
const vibrations: Partial<Record<PurchaseScene, number[]>> = {
  received: [12],
  ready: [10, 40, 14],
};

/**
 * Changes the screen inside a view transition, which carries the plate and the card from one scene
 * to the next (packages/ui, motion.css). Without them in the browser, the scene changes at once.
 */
function changeScreen(change: () => void): void {
  if (typeof document.startViewTransition !== "function") {
    change();
    window.scrollTo(0, 0);
    return;
  }
  const transition = document.startViewTransition(() => {
    flushSync(change);
    window.scrollTo(0, 0);
  });
  // Skipped (a hidden tab, another change right after): the scene has changed all the same.
  transition.ready.catch(() => undefined);
}

/**
 * The scene on the screen, on its way to `target` one scene at a time and never shorter than it
 * takes to read. The first one is shown as it is; `moved` says that a later one took its place.
 * Null keeps the current scene.
 */
export function useScene(target: PurchaseScene | null): {
  scene: PurchaseScene | null;
  moved: boolean;
} {
  const [shown, setShown] = useState<{ scene: PurchaseScene; moved: boolean } | null>(null);
  const shownAt = useRef(0);

  useEffect(() => {
    if (target === null || target === shown?.scene) {
      return;
    }
    if (shown === null) {
      shownAt.current = performance.now();
      setShown({ scene: target, moved: false });
      return;
    }
    const scene = nextScene(shown.scene, target);
    const minimum = shown.moved ? (sceneMinimumMs[shown.scene] ?? 0) : 0;
    const timer = setTimeout(
      () => {
        changeScreen(() => {
          shownAt.current = performance.now();
          setShown({ scene, moved: true });
        });
        const vibration = vibrations[scene];
        if (vibration !== undefined && "vibrate" in navigator) {
          navigator.vibrate(vibration);
        }
      },
      Math.max(0, shownAt.current + minimum - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [shown, target]);

  return { scene: shown?.scene ?? target, moved: shown?.moved ?? false };
}
