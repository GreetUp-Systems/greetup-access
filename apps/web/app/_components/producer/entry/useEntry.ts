"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { type AdmittedTicket, type EventEntry, getEventEntry } from "../../../_lib/api/entry";
import { arrivedCodes, withAdmitted } from "../../../_lib/producer/entry";
import { useSession } from "../../../_lib/session";

/** While Entrada is open and in view (SPEC-009 §8): other phones may be reading too. */
const LIVE_MS = 5_000;

export interface DoorEntry {
  entry: EventEntry | null;
  /** The codes that arrived in the last change, to stand out in the list. */
  arrived: readonly string[];
  /** The first reading failed; a later one keeps what is on the screen. */
  failed: boolean;
  retry: () => void;
  /** Counts who has just gone in here, before the next reading. */
  admit: (admitted: AdmittedTicket) => void;
}

/** Who went in, read again every 5 s while the door is open and the page in view. */
export function useEntry(eventId: string, live: boolean): DoorEntry {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const [entry, setEntry] = useState<EventEntry | null>(null);
  const entryRef = useRef<EventEntry | null>(null);
  const [arrived, setArrived] = useState<readonly string[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const admittedAt = useRef(0);

  const show = useCallback((next: EventEntry): void => {
    const codes = arrivedCodes(entryRef.current, next);
    entryRef.current = next;
    setEntry(next);
    if (codes.length > 0) {
      setArrived(codes);
    }
  }, []);

  useEffect(() => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setFailed(false);

    const read = async (): Promise<void> => {
      clearTimeout(timer);
      const startedAt = performance.now();
      try {
        const next = await getEventEntry(await tokenRef.current(), eventId);
        // A reading that began before someone went in here does not know about them yet.
        if (!over && startedAt >= admittedAt.current) {
          show(next);
          setFailed(false);
        }
      } catch {
        if (!over && entryRef.current === null) {
          setFailed(true);
        }
      } finally {
        if (!over && live && document.visibilityState === "visible") {
          timer = setTimeout(() => void read(), LIVE_MS);
        }
      }
    };
    const onVisibility = (): void => {
      clearTimeout(timer);
      if (live && document.visibilityState === "visible") {
        void read();
      }
    };

    void read();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [eventId, live, attempt, show]);

  const admit = useCallback(
    (admitted: AdmittedTicket): void => {
      admittedAt.current = performance.now();
      if (entryRef.current !== null) {
        show(withAdmitted(entryRef.current, admitted));
      }
    },
    [show],
  );

  return { entry, arrived, failed, retry: () => setAttempt((value) => value + 1), admit };
}
