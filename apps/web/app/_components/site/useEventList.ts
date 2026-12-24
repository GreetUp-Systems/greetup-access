"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { type EventListing, getFacets, getListing } from "../../_lib/api/listing";
import {
  freshMs,
  keepPage,
  type KeptPage,
  keptPage,
  listKey,
  type ListPage,
} from "../../_lib/site/list-memory";
import type { ListingFilters } from "../../_lib/site/listing-filters";

/** What the server drew the page with; null when it could not read the list. */
export interface DrawnList {
  filters: ListingFilters;
  page: ListPage | null;
  drawnAt: number;
}

export interface EventList {
  filters: ListingFilters;
  /** The last list read: while the next one comes, the page keeps showing it. */
  page: ListPage | null;
  status: "ready" | "loading" | "failed";
  /** Applies the filters here, and in the page's address without a step back for each one. */
  change: (filters: ListingFilters) => void;
  retry: () => void;
  more: { status: "none" | "ready" | "loading" | "failed"; load: () => void };
}

interface State {
  filters: ListingFilters;
  page: ListPage | null;
  status: EventList["status"];
}

/** The largest page the API gives. */
const apiPageLimit = 24;

/**
 * The events of the Início and of the Explorar (SPEC-016 §6): the filters, their list and counts.
 * `start` are the filters of the address now, which on the way back from an event are not those the
 * server drew the page with; the list comes from memory then.
 */
export function useEventList({
  start,
  drawn,
  pageSize,
  address,
}: {
  start: ListingFilters;
  drawn: DrawnList;
  pageSize: number;
  address: (filters: ListingFilters) => string;
}): EventList {
  const [state, setState] = useState<State>(() => {
    const key = listKey(start, pageSize);
    const same = key === listKey(drawn.filters, pageSize);
    const kept = keptPage(key);
    if (kept !== undefined && (!same || kept.drawnAt === drawn.drawnAt)) {
      return { filters: start, page: kept, status: "ready" };
    }
    if (same && drawn.page !== null) {
      return { filters: start, page: drawn.page, status: "ready" };
    }
    return { filters: start, page: drawn.page, status: same ? "failed" : "loading" };
  });
  const [moreStatus, setMoreStatus] = useState<"idle" | "loading" | "failed">("idle");
  const reading = useRef<AbortController | null>(null);

  const keep = useCallback(
    (filters: ListingFilters, page: ListPage, at = Date.now()): void => {
      const kept: KeptPage = { ...page, at, drawnAt: drawn.drawnAt };
      keepPage(listKey(filters, pageSize), kept);
    },
    [drawn.drawnAt, pageSize],
  );

  const read = useCallback(
    async (filters: ListingFilters, limit = pageSize, quiet = false): Promise<void> => {
      reading.current?.abort();
      const controller = new AbortController();
      reading.current = controller;
      const { signal } = controller;
      try {
        const [listing, facets] = await Promise.all([
          getListing(filters, { limit, signal }),
          getFacets(filters, { signal }),
        ]);
        if (signal.aborted) {
          return;
        }
        keep(filters, { listing, facets });
        setState({ filters, page: { listing, facets }, status: "ready" });
      } catch {
        if (!signal.aborted && !quiet) {
          setState((current) => ({ ...current, status: "failed" }));
        }
      }
    },
    [keep, pageSize],
  );

  // Once, on the page's arrival: what it shows goes to the memory, or is read when it is missing or
  // has been there for too long.
  const arrival = useRef({ ...state, drawnPage: drawn.page });
  useEffect(() => {
    const { filters, page, status, drawnPage } = arrival.current;
    if (status === "loading") {
      void read(filters);
    } else if (status === "ready" && page !== null) {
      const kept = page === drawnPage ? undefined : keptPage(listKey(filters, pageSize));
      if (kept === undefined) {
        keep(filters, page);
      } else if (Date.now() - kept.at > freshMs && page.listing.items.length <= apiPageLimit) {
        void read(filters, Math.max(pageSize, page.listing.items.length), true);
      }
    }
    return () => reading.current?.abort();
  }, [keep, pageSize, read]);

  const change = useCallback(
    (filters: ListingFilters): void => {
      window.history.replaceState(null, "", address(filters));
      setMoreStatus("idle");
      const kept = keptPage(listKey(filters, pageSize));
      if (kept !== undefined && Date.now() - kept.at < freshMs) {
        reading.current?.abort();
        setState({ filters, page: kept, status: "ready" });
        return;
      }
      setState((current) => ({ ...current, filters, status: "loading" }));
      void read(filters);
    },
    [address, pageSize, read],
  );

  const { filters, page, status } = state;
  const retry = useCallback((): void => {
    setState((current) => ({ ...current, status: "loading" }));
    void read(filters);
  }, [filters, read]);

  const loadMore = useCallback(async (): Promise<void> => {
    const cursor = page?.listing.nextCursor ?? null;
    if (page === null || cursor === null) {
      return;
    }
    setMoreStatus("loading");
    try {
      const next = await getListing(filters, { limit: pageSize, cursor });
      const longer: ListPage = { ...page, listing: appended(page.listing, next) };
      // Only onto the list it continues: the filters may have changed meanwhile.
      setState((current) => (current.page === page ? { ...current, page: longer } : current));
      keep(filters, longer);
      setMoreStatus("idle");
    } catch {
      setMoreStatus("failed");
    }
  }, [filters, keep, page, pageSize]);

  return useMemo<EventList>(() => {
    const hasMore = page !== null && page.listing.nextCursor !== null;
    return {
      filters,
      page,
      status,
      change,
      retry,
      more: {
        status: !hasMore ? "none" : moreStatus === "idle" ? "ready" : moreStatus,
        load: () => void loadMore(),
      },
    };
  }, [filters, page, status, change, retry, moreStatus, loadMore]);
}

function appended(listing: EventListing, next: EventListing): EventListing {
  // An event that changed places between the two pages is not shown twice.
  const shown = new Set(listing.items.map((item) => item.slug));
  return { ...next, items: [...listing.items, ...next.items.filter((i) => !shown.has(i.slug))] };
}
