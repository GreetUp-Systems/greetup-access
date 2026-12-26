"use client";

import { useEffect, useRef, useState } from "react";

import { getRecentSales, getSalesSummary, type SalesPeriod } from "../../_lib/api/producer";
import { type SaleArrival, saleArrival, type SalesReading } from "../../_lib/producer/dashboard";
import { useSession } from "../../_lib/session";

const recentLimit = 4;
/** While the Painel is open and in view (SPEC-015 L3). */
const LIVE_MS = 30_000;
/** How long the chart keeps today's bar in reading when a sale arrives (L4). */
const ARRIVAL_MS = 3_200;

/**
 * The Painel's sales: the numbers of the period and the last sales, read again every 30 s while the
 * page is in view, and at once when the person comes back to it. The first reading that fails offers
 * to try again; a later one keeps what is on the screen. `arrival` is what the last reading brought,
 * for the time the screen shows it.
 */
export function useLiveSales({
  period,
  enabled,
  onRead,
}: {
  period: SalesPeriod;
  enabled: boolean;
  /** Reads what goes with the sales (the events, with what each one sold). */
  onRead: () => Promise<void>;
}) {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const onReadRef = useRef(onRead);
  onReadRef.current = onRead;

  const [reading, setReading] = useState<SalesReading | null>(null);
  const readingRef = useRef<SalesReading | null>(null);
  const [arrival, setArrival] = useState<SaleArrival | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let readAt = 0;
    let busy = false;
    setFailed(false);

    const read = async (live: boolean): Promise<void> => {
      busy = true;
      clearTimeout(timer);
      try {
        const token = await tokenRef.current();
        const [summary, recent] = await Promise.all([
          getSalesSummary(token, period),
          getRecentSales(token, recentLimit),
          live ? onReadRef.current() : undefined,
        ]);
        if (cancelled) {
          return;
        }
        const next = { summary, recent };
        const arrived = readingRef.current === null ? null : saleArrival(readingRef.current, next);
        readingRef.current = next;
        setReading(next);
        setFailed(false);
        if (arrived !== null) {
          setArrival(arrived);
        }
      } catch {
        // Something of this period is on the screen: it stays, and the next reading tries again.
        if (!cancelled && readingRef.current?.summary.period !== period) {
          setFailed(true);
        }
      } finally {
        busy = false;
        readAt = Date.now();
        if (!cancelled) {
          schedule();
        }
      }
    };
    const inView = (): boolean => document.visibilityState === "visible";
    const schedule = (): void => {
      clearTimeout(timer);
      if (inView()) {
        timer = setTimeout(() => void read(true), Math.max(0, readAt + LIVE_MS - Date.now()));
      }
    };
    const onVisibility = (): void => {
      if (inView() && !busy) {
        schedule();
      } else if (!inView()) {
        clearTimeout(timer);
      }
    };

    void read(false);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, period, attempt]);

  useEffect(() => {
    if (arrival === null) {
      return;
    }
    const timer = setTimeout(() => setArrival(null), ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [arrival]);

  return {
    summary: reading?.summary ?? null,
    recent: reading?.recent ?? null,
    arrival,
    failed,
    retry: () => setAttempt((value) => value + 1),
  };
}
