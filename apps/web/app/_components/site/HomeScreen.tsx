"use client";

import { Button } from "@access/ui/components/button";
import { motionAllowed } from "@access/ui/lib/motion";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getHome, type SiteHome } from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { chooseSiteCity, useSiteCity } from "../../_lib/site/city-store";
import { keepCity, keepHome, keptHome } from "../../_lib/site/list-memory";
import {
  exploreHref,
  homeHref,
  type ListingFilters,
  noFilters,
  parseFilters,
} from "../../_lib/site/listing-filters";
import { homePageSize } from "../../_lib/site/page-size";
import { EventOpening } from "../event/EventOpening";
import { CityTiles } from "./CityTiles";
import { EventBrowser } from "./EventBrowser";
import { EventTile } from "./EventTile";
import { Highlights } from "./Highlights";
import { ProducersBand } from "./ProducersBand";
import { SiteFrame } from "./SiteFrame";
import type { SiteBrowse } from "./SiteHeader";
import { type DrawnList, useEventList } from "./useEventList";
import { useOpenEvent } from "./useOpenEvent";

/**
 * The Início's sections, of the city chosen; the last ones stay while the next are read. What the
 * server could not read is asked again here, and once more when the list is back (`listReady`).
 */
function useHome(
  city: number | null,
  drawnCity: number | null,
  drawn: SiteHome | null,
  listReady: boolean,
) {
  const [home, setHome] = useState<SiteHome | null>(() =>
    city === drawnCity ? drawn : (keptHome(city) ?? drawn),
  );
  const shown = useRef<number | null | undefined>(
    (city === drawnCity && drawn !== null) || keptHome(city) !== undefined ? city : undefined,
  );

  useEffect(() => {
    if (drawn !== null) {
      keepHome(drawnCity, drawn);
    }
  }, [drawn, drawnCity]);

  useEffect(() => {
    if (shown.current === city) {
      return;
    }
    const kept = keptHome(city);
    if (kept !== undefined) {
      shown.current = city;
      setHome(kept);
      return;
    }
    const controller = new AbortController();
    getHome(city, { signal: controller.signal }).then(
      (next) => {
        shown.current = city;
        keepHome(city, next);
        setHome(next);
      },
      // The list below says that the connection failed; what was here stays.
      () => undefined,
    );
    return () => controller.abort();
  }, [city, listReady]);

  return home;
}

/**
 * Figma: Início (325:31 on the desktop, 327:575 on the phone). The highlights, the events with
 * their filters, the way in for producers, the cities and the latest events (SPEC-016 16C).
 */
export function HomeScreen({
  city: drawnCity,
  home: drawnHome,
  drawn,
}: {
  city: City | null;
  home: SiteHome | null;
  drawn: DrawnList;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const city = useSiteCity(drawnCity);
  const [start] = useState<ListingFilters>(() => ({
    ...parseFilters(params),
    q: null,
    city: city?.code ?? null,
  }));
  const list = useEventList({ start, drawn, pageSize: homePageSize, address: homeHref });
  const home = useHome(
    city?.code ?? null,
    drawnCity?.code ?? null,
    drawnHome,
    list.status === "ready",
  );
  const { opening, open, cancel } = useOpenEvent();
  const { filters, change } = list;

  const chooseCity = useCallback(
    (next: City | null): void => {
      chooseSiteCity(next);
      keepCity(next);
      change({ ...filters, city: next?.code ?? null });
    },
    [change, filters],
  );

  const browse = useMemo<SiteBrowse>(
    () => ({
      city,
      query: null,
      filters,
      onSearch: (q) => router.push(exploreHref({ ...noFilters, q })),
      onCity: chooseCity,
      onCitySearch: (next) => {
        chooseSiteCity(next);
        keepCity(next);
        router.push(exploreHref({ ...noFilters, city: next.code }));
      },
      leaves: true,
    }),
    [chooseCity, city, filters, router],
  );

  const featured = home?.featured ?? [];
  const recent = home?.recent ?? [];
  const cities = home?.cities ?? [];

  return (
    <SiteFrame
      browse={browse}
      over={opening === null ? null : <EventOpening event={opening} onBack={cancel} />}
    >
      <h1 className="sr-only">Access: ingressos para eventos</h1>
      {featured.length === 0 ? null : (
        // Another city is another deck, from its first poster.
        <Highlights
          key={featured.map((event) => event.slug).join()}
          events={featured}
          onOpen={open}
        />
      )}
      <div className="px-4">
        <div className="mx-auto flex max-w-page-content flex-col gap-10 py-6 md:gap-16 md:py-10">
          <EventBrowser
            place="home"
            list={list}
            city={city}
            onCity={chooseCity}
            onFilters={(next) => {
              if (next.city === null && city !== null) {
                chooseSiteCity(null);
              }
              change(next);
            }}
            onOpen={open}
          />
          <ProducersBand />
          {cities.length === 0 ? null : (
            <CityTiles
              cities={cities}
              onCity={(next) => {
                chooseCity(next);
                document
                  .getElementById("eventos")
                  ?.scrollIntoView({ behavior: motionAllowed() ? "smooth" : "auto" });
              }}
            />
          )}
          {recent.length === 0 ? null : (
            <section
              aria-labelledby="recentes-titulo"
              className="reveal flex flex-col gap-4 md:gap-5"
            >
              <div className="flex items-center justify-between gap-4 md:items-end">
                <div className="flex flex-col gap-1">
                  <h2
                    id="recentes-titulo"
                    className="type-heading-h4 text-text-primary md:type-heading-h2"
                  >
                    Recém-anunciados
                  </h2>
                  <p className="hidden type-body-m text-text-tertiary md:block">
                    Acabaram de abrir as vendas.
                  </p>
                </div>
                <Button variant="ghost" asChild>
                  <Link href={exploreHref({ ...noFilters, city: city?.code ?? null })}>
                    Ver tudo
                    <ChevronRight aria-hidden />
                  </Link>
                </Button>
              </div>
              <ul className="-mx-4 scroll-row gap-4 px-4 md:mx-0 md:grid md:showcase-grid md:gap-6 md:px-0">
                {recent.map((event) => (
                  <li key={event.slug} className="grid w-search-field shrink-0 md:w-auto">
                    <EventTile event={event} onOpen={open} origin="recent" lazy />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </SiteFrame>
  );
}
