"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef } from "react";

import { questionScene, sceneArrived } from "../../../_lib/producer/question-scene";

/** Within it, the same address asked again (a second Enter) is the same step. */
const repeatMs = 1000;

export interface FlowTrail {
  /** Goes to an address of the flow: back in the history when it is there, or as a new entry. */
  go: (href: string) => void;
  /** Goes back to `href`, or takes the place of this entry when the page opened straight here. */
  back: (href: string) => void;
  /** The screen of this address is on. */
  arrived: (href: string) => void;
  /** The flow is over: its entries are not gone back to. */
  forget: () => void;
}

/**
 * The addresses of the Recebimento in the order of the browser's history (SPEC-015 R10, F7), so that
 * "Voltar", the progress and "Corrigir" step through it instead of piling up entries, and the browser's
 * own back does the same.
 */
export function useFlowTrail(): FlowTrail {
  const router = useRouter();
  const trail = useRef<string[]>([]);
  const heading = useRef<string | null>(null);

  const arrived = useCallback((href: string) => {
    heading.current = null;
    const at = trail.current.lastIndexOf(href);
    trail.current = at < 0 ? [...trail.current, href] : trail.current.slice(0, at + 1);
    sceneArrived();
  }, []);

  /** Whether the address was in the history, and the browser went back to it. */
  const stepBackTo = useCallback((href: string): boolean => {
    const at = trail.current.lastIndexOf(href);
    if (at < 0) {
      return false;
    }
    window.history.go(at - (trail.current.length - 1));
    return true;
  }, []);

  const go = useCallback(
    (href: string) => {
      const { pathname, search } = window.location;
      if (heading.current === href || pathname + search === href) {
        return;
      }
      heading.current = href;
      setTimeout(() => {
        if (heading.current === href) {
          heading.current = null;
        }
      }, repeatMs);
      questionScene(
        () => {
          if (stepBackTo(href)) {
            return;
          }
          // Another question of the same page needs nothing from the server.
          if (href.split("?")[0] === pathname) {
            window.history.pushState(null, "", href);
          } else {
            router.push(href);
          }
        },
        { direction: trail.current.includes(href) ? -1 : 1 },
      );
    },
    [router, stepBackTo],
  );

  const back = useCallback(
    (href: string) =>
      questionScene(
        () => {
          if (stepBackTo(href)) {
            return;
          }
          trail.current = trail.current.slice(0, -1);
          router.replace(href);
        },
        { direction: -1 },
      ),
    [router, stepBackTo],
  );

  const forget = useCallback(() => {
    trail.current = [];
  }, []);

  return useMemo(() => ({ go, back, arrived, forget }), [go, back, arrived, forget]);
}
