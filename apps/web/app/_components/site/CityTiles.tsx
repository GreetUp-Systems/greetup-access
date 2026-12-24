"use client";

import cardArt from "@access/ui/assets/cover-card.svg";

import type { SiteHome } from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { siteCityLabel } from "../../_lib/site/city";
import { eventCount } from "../../_lib/site/listing-filters";

/**
 * Figma: Pelas cidades (325:685, 327:976): the cities with more events, over the cover of the best
 * sold of each, out of focus until someone points at it. Choosing one is choosing the site's city.
 */
export function CityTiles({
  cities,
  onCity,
}: {
  cities: SiteHome["cities"];
  onCity: (city: City) => void;
}) {
  return (
    <section aria-labelledby="cidades-titulo" className="reveal flex flex-col gap-4 md:gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="cidades-titulo" className="type-heading-h4 text-text-primary md:type-heading-h2">
          Pelas cidades
        </h2>
        <p className="hidden type-body-m text-text-tertiary md:block">
          Veja o que está à venda em cada lugar.
        </p>
      </div>
      <ul className="-mx-4 scroll-row gap-3 px-4 md:mx-0 md:grid md:grid-cols-6 md:gap-5 md:px-0">
        {cities.map((city) => (
          <li key={city.code} className="w-column-m shrink-0 md:w-auto">
            <button
              type="button"
              aria-label={`${siteCityLabel(city)}, ${eventCount(city.count)}`}
              onClick={() => onCity({ code: city.code, name: city.name, uf: city.uf })}
              className="relative isolate flex h-column-m w-full cursor-pointer flex-col justify-end gap-0-5 overflow-hidden rounded-xl p-4 text-left outline-none after:absolute after:inset-0 after:rounded-xl after:border after:border-glass-rim focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent md:h-card-art"
            >
              <img
                src={city.coverUrl ?? cardArt.src}
                alt=""
                loading="lazy"
                draggable={false}
                className="city-cover"
              />
              <span
                aria-hidden
                className="absolute inset-0 -z-10 bg-linear-to-t from-glass-scrim to-glass-clear to-80%"
              />
              <span className="line-clamp-2 type-body-l-strong text-text-primary">{city.name}</span>
              <span className="type-body-s text-text-secondary">{eventCount(city.count)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
