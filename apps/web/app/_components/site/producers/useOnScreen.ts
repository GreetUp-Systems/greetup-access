"use client";

import { type RefObject, useEffect, useState } from "react";

/** Whether the element is in the window, or has been left behind by the scroll. */
export type Place = "ahead" | "on" | "behind";

export function useOnScreen(ref: RefObject<HTMLElement | null>, initial: Place): Place {
  const [place, setPlace] = useState<Place>(initial);
  useEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry !== undefined) {
        setPlace(
          entry.isIntersecting ? "on" : entry.boundingClientRect.top < 0 ? "behind" : "ahead",
        );
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return place;
}
