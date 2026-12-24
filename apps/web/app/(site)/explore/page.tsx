import type { Metadata } from "next";
import { cookies } from "next/headers";

import { Providers } from "../../_components/Providers";
import { ExploreScreen } from "../../_components/site/ExploreScreen";
import { type EventListing, getCities, getFacets, getListing } from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { cityCookie, parseCity } from "../../_lib/site/city";
import { noFilters, parseFilters } from "../../_lib/site/listing-filters";
import { explorePageSize } from "../../_lib/site/page-size";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explorar eventos · Access",
  description: "Busque eventos por nome, lugar, cidade, data, categoria e preço.",
};

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The address only has the city's code; its name is in the cookie, in an event or in the list. */
async function cityOf(code: number | null, listing: EventListing | null): Promise<City | null> {
  if (code === null) {
    return null;
  }
  const chosen = parseCity((await cookies()).get(cityCookie)?.value);
  const listed = listing?.items[0]?.city;
  if (chosen?.code === code) {
    return chosen;
  }
  if (listed?.code === code) {
    return listed;
  }
  const cities = await getCities(noFilters).catch(() => []);
  const found = cities.find((city) => city.code === code);
  return found === undefined ? null : { code, name: found.name, uf: found.uf };
}

/** The Explorar (SPEC-016 16C): the address has the whole search. */
export default async function ExplorePage({ searchParams }: PageProps) {
  const filters = parseFilters(await searchParams);
  const page = await Promise.all([
    getListing(filters, { limit: explorePageSize }),
    getFacets(filters),
  ]).then(
    ([listing, facets]) => ({ listing, facets }),
    () => null,
  );
  const city = await cityOf(filters.city, page?.listing ?? null);
  const drawnAt = Date.now();

  return (
    <Providers>
      <ExploreScreen key={drawnAt} city={city} drawn={{ filters, page, drawnAt }} />
    </Providers>
  );
}
