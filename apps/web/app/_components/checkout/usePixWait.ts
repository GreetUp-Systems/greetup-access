"use client";

import type { PixWait } from "@access/ui/components/pix";
import { useEffect, useState } from "react";

const middleMs = 30_000;
const longMs = 120_000;

/** How long the current wait has lasted (SPEC-014 9E and M16); it starts again with `scene`. */
export function usePixWait(scene: string): PixWait {
  const [waited, setWaited] = useState<{ scene: string; wait: PixWait }>({ scene, wait: "start" });

  useEffect(() => {
    const middle = setTimeout(() => setWaited({ scene, wait: "middle" }), middleMs);
    const long = setTimeout(() => setWaited({ scene, wait: "long" }), longMs);
    return () => {
      clearTimeout(middle);
      clearTimeout(long);
    };
  }, [scene]);

  return waited.scene === scene ? waited.wait : "start";
}
