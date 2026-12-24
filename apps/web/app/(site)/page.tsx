import type { Metadata } from "next";
import { cookies } from "next/headers";

import { Providers } from "../_components/Providers";
import { HomeScreen } from "../_components/site/HomeScreen";
import { getFacets, getHome, getListing } from "../_lib/api/listing";
import { cityCookie, parseCity } from "../_lib/site/city";
import { type ListingFilters, parseFilters } from "../_lib/site/listing-filters";
import { homePageSize } from "../_lib/site/page-size";

// The city comes with the request and the availability changes all the time: nothing is cached.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Access · Ingressos para eventos",
  description:
    "Shows, festas, teatro, cursos e mais. Escolha o evento, pague por Pix e receba o ingresso com QR Code na hora.",
};

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The Início (SPEC-016 16C), already in the city this browser chose (S31). */
export default async function HomePage({ searchParams }: PageProps) {
  const city = parseCity((await cookies()).get(cityCookie)?.value);
  const code = city?.code ?? null;
  const filters: ListingFilters = { ...parseFilters(await searchParams), q: null, city: code };
  // A part that fails is a part left out: the page still opens, and offers to try again.
  const [home, page] = await Promise.all([
    getHome(code).catch(() => null),
    Promise.all([getListing(filters, { limit: homePageSize }), getFacets(filters)]).then(
      ([listing, facets]) => ({ listing, facets }),
      () => null,
    ),
  ]);
  const drawnAt = Date.now();

  return (
    <Providers>
      <HomeScreen key={drawnAt} city={city} home={home} drawn={{ filters, page, drawnAt }} />
    </Providers>
  );
}
