"use client";

import { Skeleton } from "@access/ui/components/skeleton";
import {
  Calendar,
  ChevronRight,
  type LucideIcon,
  MapPin,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useState } from "react";

import { getFacets } from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { siteCityLabel } from "../../_lib/site/city";
import {
  emptyTitle,
  eventCount,
  type ListingFilters,
  type Suggestion,
  suggestions,
} from "../../_lib/site/listing-filters";

const icons: Record<Suggestion["kind"], LucideIcon> = {
  date: Calendar,
  city: MapPin,
  filter: SlidersHorizontal,
  search: Search,
};
const mostSuggestions = 2;

/**
 * Figma: Vazio of Explorar · Sem resultados (357:2217). What was looked for, and up to two ways that
 * have events, each with how many (SPEC-016 S7).
 */
export function EmptyResult({
  filters,
  city,
  onApply,
}: {
  filters: ListingFilters;
  city: City | null;
  onApply: (filters: ListingFilters) => void;
}) {
  const where = city === null ? null : siteCityLabel(city);
  const [found, setFound] = useState<Array<Suggestion & { count: number }> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setFound(null);
    void Promise.all(
      suggestions(filters, where).map(async (suggestion) => ({
        ...suggestion,
        // A count that fails is a suggestion left out, not a page that fails.
        count: await getFacets(suggestion.filters, { signal }).then(
          (facets) => facets.total,
          () => 0,
        ),
      })),
    ).then((counted) => {
      if (!signal.aborted) {
        setFound(counted.filter(({ count }) => count > 0).slice(0, mostSuggestions));
      }
    });
    return () => controller.abort();
  }, [filters, where]);

  return (
    <div className="flex flex-col items-center gap-6 py-8 text-center rise md:py-12">
      <span
        aria-hidden
        className="flex size-thumbnail-s items-center justify-center rounded-full bg-bg-subtle text-icon-secondary"
      >
        <Search className="size-icon-lg" />
      </span>
      <div className="flex flex-col gap-2">
        <h3 className="type-heading-h3 text-text-primary">{emptyTitle(filters, where)}</h3>
        {found?.length === 0 ? null : (
          <p className="type-body-m text-text-secondary">
            Isto aqui está perto do que você procura.
          </p>
        )}
      </div>
      {found?.length === 0 ? null : (
        <ul className="w-full max-w-dialog divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-surface text-left">
          {(found ?? [null, null]).map((suggestion, index) => {
            if (suggestion === null) {
              return (
                <li key={index} className="flex h-bar items-center gap-4 px-4">
                  <Skeleton className="size-control-md rounded-md" />
                  <Skeleton className="h-4 w-column-l rounded-sm" />
                </li>
              );
            }
            const Icon = icons[suggestion.kind];
            return (
              <li key={suggestion.label}>
                <button
                  type="button"
                  onClick={() => onApply(suggestion.filters)}
                  className="flex min-h-bar w-full cursor-pointer items-center gap-4 rounded-lg px-4 py-3 text-left outline-none hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
                >
                  <span
                    aria-hidden
                    className="flex size-control-md shrink-0 items-center justify-center rounded-md bg-bg-subtle text-icon-secondary"
                  >
                    <Icon className="size-icon-md" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="type-body-l-strong text-text-primary">{suggestion.label}</span>
                    <span className="type-body-s text-text-secondary">
                      {eventCount(suggestion.count)}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-icon-md shrink-0 text-icon-secondary" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
