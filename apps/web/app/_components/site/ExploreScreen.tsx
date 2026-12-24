"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { City } from "../../_lib/api/producer";
import { unnamedCity } from "../../_lib/site/city";
import { chooseSiteCity } from "../../_lib/site/city-store";
import { keepCity, keptCity } from "../../_lib/site/list-memory";
import {
  exploreHref,
  type ListingFilters,
  noFilters,
  parseFilters,
} from "../../_lib/site/listing-filters";
import { explorePageSize } from "../../_lib/site/page-size";
import { EventOpening } from "../event/EventOpening";
import { EventBrowser } from "./EventBrowser";
import { SiteFrame } from "./SiteFrame";
import type { SiteBrowse } from "./SiteHeader";
import { type DrawnList, useEventList } from "./useEventList";
import { useOpenEvent } from "./useOpenEvent";

/**
 * Figma: Explorar (355:1759 on the desktop, 358:2380 on the phone). Every event on sale, with the
 * search, the city and the filters in the page's address: here it is the address that says the
 * city, so a link shows everyone the same (SPEC-016 S31).
 */
export function ExploreScreen({ city: drawnCity, drawn }: { city: City | null; drawn: DrawnList }) {
  const params = useSearchParams();
  const [start] = useState<ListingFilters>(() => parseFilters(params));
  const list = useEventList({ start, drawn, pageSize: explorePageSize, address: exploreHref });
  const { opening, open, cancel } = useOpenEvent();
  const { filters, change } = list;

  useEffect(() => keepCity(drawnCity), [drawnCity]);
  const city = useMemo<City | null>(() => {
    if (filters.city === null) {
      return null;
    }
    const known = filters.city === drawnCity?.code ? drawnCity : keptCity(filters.city);
    return known ?? unnamedCity(filters.city);
  }, [drawnCity, filters.city]);

  const apply = useCallback(
    (next: ListingFilters, chosen?: City | null): void => {
      if (chosen !== undefined) {
        chooseSiteCity(chosen);
        keepCity(chosen);
      }
      change(next);
    },
    [change],
  );

  const browse = useMemo<SiteBrowse>(() => {
    const restart = (next: Partial<ListingFilters>, chosen?: City): void => {
      apply({ ...noFilters, sort: filters.sort, ...next }, chosen);
      window.scrollTo(0, 0);
    };
    return {
      city,
      query: filters.q,
      filters,
      onSearch: (q) => restart({ q }),
      onCity: (next) => apply({ ...filters, city: next?.code ?? null }, next),
      onCitySearch: (next) => restart({ city: next.code }, next),
      leaves: false,
    };
  }, [apply, city, filters]);

  return (
    <SiteFrame
      back
      browse={browse}
      over={opening === null ? null : <EventOpening event={opening} onBack={cancel} />}
    >
      <div className="px-4">
        <div className="mx-auto max-w-page-content pt-2 pb-10 md:pt-10 md:pb-20">
          <EventBrowser
            place="explore"
            list={list}
            city={city}
            onCity={browse.onCity}
            onFilters={(next) =>
              apply(next, next.city === null && city !== null ? null : undefined)
            }
            onOpen={open}
          />
        </div>
      </div>
    </SiteFrame>
  );
}
