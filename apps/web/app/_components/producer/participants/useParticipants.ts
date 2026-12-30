"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { type Participants, searchParticipants } from "../../../_lib/api/participants";
import {
  newlyEntered,
  type ParticipantsChoice,
  participantsFilter,
  withReading,
} from "../../../_lib/producer/participants";
import { useSession } from "../../../_lib/session";

/** While the door is open and the list in view (SPEC-012 §6). */
const LIVE_MS = 5_000;
/** The time of a pause in the typing. */
const TYPING_MS = 250;
const PAGE = 50;
/** The most the API reads at once. */
const MOST = 200;

export interface ParticipantsReading {
  /** Null until the first answer. */
  view: Participants | null;
  /** The list on the screen is still of the search before. */
  searching: boolean;
  failed: boolean;
  /** Who went in between the last two readings. */
  arrived: readonly string[];
  retry: () => void;
  more: { busy: boolean; failed: boolean; load: () => void } | null;
}

/**
 * The people of an event under what the producer chose: read at each change, a page at a time, and again
 * every 5 s while the door is open. A reading that fails keeps what is on the screen.
 */
export function useParticipants(eventId: string, choice: ParticipantsChoice): ParticipantsReading {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const [view, setView] = useState<Participants | null>(null);
  const viewRef = useRef<Participants | null>(null);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [arrived, setArrived] = useState<readonly string[]>([]);
  const [moreState, setMoreState] = useState<"idle" | "busy" | "failed">("idle");
  const [attempt, setAttempt] = useState(0);
  /** Changes with the search: an answer of another one is not shown. */
  const turn = useRef(0);

  const { query, entry, ticketTypeId } = choice;
  const text = query.trim();
  const typedRef = useRef(text);

  const show = useCallback((next: Participants): void => {
    viewRef.current = next;
    setView(next);
  }, []);

  const filter = useCallback(
    () => participantsFilter({ query: text, entry, ticketTypeId }, viewRef.current?.door ?? null),
    [text, entry, ticketTypeId],
  );

  useEffect(() => {
    const mine = (turn.current += 1);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const current = (): boolean => turn.current === mine;
    let first = true;

    const read = async (): Promise<void> => {
      clearTimeout(timer);
      const before = first ? null : viewRef.current;
      const limit = Math.min(MOST, Math.max(PAGE, before?.items.length ?? 0));
      try {
        const reading = await searchParticipants(
          await tokenRef.current(),
          eventId,
          { ...filter(), limit },
          controller.signal,
        );
        if (!current()) {
          return;
        }
        const entered = newlyEntered(before, reading);
        show(withReading(before, reading));
        if (entered.length > 0) {
          setArrived(entered);
        }
        first = false;
        setFailed(false);
      } catch {
        if (current() && first) {
          setFailed(true);
        }
      } finally {
        if (current()) {
          setSearching(false);
          if (viewRef.current?.door === "open" && document.visibilityState === "visible") {
            timer = setTimeout(() => void read(), LIVE_MS);
          }
        }
      }
    };
    const onVisibility = (): void => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        void read();
      }
    };

    setFailed(false);
    setArrived([]);
    setMoreState("idle");
    setSearching(viewRef.current !== null);
    // Only the typing waits; a filter answers at once.
    const typing = typedRef.current !== text;
    typedRef.current = text;
    timer = setTimeout(() => void read(), typing ? TYPING_MS : 0);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      turn.current += 1;
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [eventId, text, filter, attempt, show]);

  const cursor = view?.nextCursor ?? null;
  const load = useCallback((): void => {
    if (cursor === null) {
      return;
    }
    const mine = turn.current;
    setMoreState("busy");
    void (async () => {
      try {
        const page = await searchParticipants(await tokenRef.current(), eventId, {
          ...filter(),
          cursor,
          limit: PAGE,
        });
        const before = viewRef.current;
        if (turn.current === mine && before !== null) {
          const known = new Set(before.items.map(({ ticketId }) => ticketId));
          show({
            ...page,
            items: [...before.items, ...page.items.filter(({ ticketId }) => !known.has(ticketId))],
          });
          setMoreState("idle");
        }
      } catch {
        if (turn.current === mine) {
          setMoreState("failed");
        }
      }
    })();
  }, [cursor, eventId, filter, show]);

  return {
    view,
    searching,
    failed,
    arrived,
    retry: () => setAttempt((value) => value + 1),
    more:
      cursor === null ? null : { busy: moreState === "busy", failed: moreState === "failed", load },
  };
}
