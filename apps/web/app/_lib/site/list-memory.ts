import type { EventListing, ListingFacets, SiteHome } from "../api/listing";
import type { City } from "../api/producer";
import { filtersQuery, type ListingFilters } from "./listing-filters";

// What the lists already read, for as long as the site is open in this tab: a way back finds the
// list as it was, with the pages that were loaded (SPEC-016 S30), and a filter turned off and on
// again answers at once. Only the browser writes here; the server's memory is of everyone.

export interface ListPage {
  listing: EventListing;
  facets: ListingFacets;
}

export interface KeptPage extends ListPage {
  /** When it was read. */
  at: number;
  /** Which page of the server it goes with (`drawnAt`): a newer one takes its place. */
  drawnAt: number;
}

/** For this long, a list read before answers without asking again. */
export const freshMs = 60_000;
const mostKept = 30;

const pages = new Map<string, KeptPage>();
const cities = new Map<number, City>();

export function listKey(filters: ListingFilters, pageSize: number): string {
  return `${pageSize}:${filtersQuery(filters).toString()}`;
}

export function keepPage(key: string, page: KeptPage): void {
  pages.delete(key);
  pages.set(key, page);
  if (pages.size > mostKept) {
    const [oldest] = pages.keys();
    pages.delete(oldest ?? "");
  }
}

export function keptPage(key: string): KeptPage | undefined {
  return pages.get(key);
}

/** The names of the cities seen, since the address only has the code. */
export function keepCity(city: City | null): void {
  if (city !== null) {
    cities.set(city.code, { code: city.code, name: city.name, uf: city.uf });
  }
}

export function keptCity(code: number | null): City | null {
  return code === null ? null : (cities.get(code) ?? null);
}

const homes = new Map<number | null, SiteHome>();

/** The Início of each city already seen, for the way back to it. */
export function keepHome(city: number | null, home: SiteHome): void {
  homes.set(city, home);
}

export function keptHome(city: number | null): SiteHome | undefined {
  return homes.get(city);
}
