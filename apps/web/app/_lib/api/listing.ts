import { filtersQuery, type ListingFilters, type ListingWhen } from "../site/listing-filters";
import { apiRequest } from "./client";
import type { City, EventCategory } from "./producer";

// Mirror of the public listing (apps/api/src/events/event-listing.types.ts, SPEC-016 §8).

/** A card of the site. */
export interface ListedEvent {
  slug: string;
  name: string;
  coverUrl: string | null;
  category: EventCategory | null;
  startsAt: string;
  venueName: string | null;
  city: City | null;
  /** The lowest price on sale; null when it sold out. */
  minPriceCents: number | null;
  soldOut: boolean;
  producerName: string;
}

export interface EventListing {
  items: ListedEvent[];
  nextCursor: string | null;
  total: number;
}

export type PriceBand = "lt100" | "100to200" | "gt200";

/** How many events each option brings, with the other filters applied and without its own (S7). */
export interface ListingFacets {
  total: number;
  when: Record<Exclude<ListingWhen, "range">, number>;
  categories: Array<{ category: EventCategory; count: number }>;
  prices: Array<{ band: PriceBand; count: number }>;
}

export interface CityWithEvents extends City {
  count: number;
}

export interface SiteHome {
  featured: ListedEvent[];
  upcoming: ListedEvent[];
  recent: ListedEvent[];
  cities: Array<CityWithEvents & { coverUrl: string | null }>;
}

type Signal = { signal?: AbortSignal };

function path(route: string, query: URLSearchParams): string {
  const text = query.toString();
  return text === "" ? route : `${route}?${text}`;
}

export function getListing(
  filters: ListingFilters,
  { limit, cursor, signal }: Signal & { limit: number; cursor?: string | null },
): Promise<EventListing> {
  const query = filtersQuery(filters);
  query.set("limit", String(limit));
  if (cursor !== undefined && cursor !== null) {
    query.set("cursor", cursor);
  }
  return apiRequest(path("/public/events", query), signal === undefined ? {} : { signal });
}

export function getFacets(
  filters: ListingFilters,
  { signal }: Signal = {},
): Promise<ListingFacets> {
  const query = filtersQuery(filters);
  // The order changes no count.
  query.delete("sort");
  return apiRequest(path("/public/events/facets", query), signal === undefined ? {} : { signal });
}

/** The cities with events under the other filters; by `name`, those whose name has it. */
export function getCities(
  filters: ListingFilters,
  { name, signal }: Signal & { name?: string } = {},
): Promise<CityWithEvents[]> {
  const query = filtersQuery(filters);
  query.delete("sort");
  query.delete("city");
  if (name !== undefined && name !== "") {
    query.set("query", name);
  }
  return apiRequest(path("/public/cities", query), signal === undefined ? {} : { signal });
}

/** The nearest city with events. Two decimals, about 1 km, are all that leaves the browser (S24). */
export async function getNearestCity(position: {
  latitude: number;
  longitude: number;
}): Promise<CityWithEvents | null> {
  const query = new URLSearchParams({
    lat: position.latitude.toFixed(2),
    lng: position.longitude.toFixed(2),
  });
  const { city } = await apiRequest<{ city: CityWithEvents | null }>(
    path("/public/cities/nearest", query),
  );
  return city;
}

export function getHome(city: number | null, { signal }: Signal = {}): Promise<SiteHome> {
  const query = new URLSearchParams(city === null ? {} : { city: String(city) });
  return apiRequest(path("/public/home", query), signal === undefined ? {} : { signal });
}

/** What the producers' page says before anyone signs up (SPEC-016 S40). */
export interface SellingTerms {
  ticketMinPriceCents: number;
  /** In cents of a dollar. */
  withdrawalMinDollarCents: number;
  /** What a person can receive in a month, in reais at the hour's rate; null without a quotation. */
  monthlyLimitCents: number | null;
}

export function getSellingTerms(): Promise<SellingTerms> {
  return apiRequest<SellingTerms>("/public/selling-terms");
}
