import { type CityView } from "../cities/cities.types";
import { type EventCategoryView } from "./events.types";
import { type ListingPreset } from "./listing-when";

/** By the event's lowest price on sale (SPEC-016 §6). */
export const priceBands = ["lt100", "100to200", "gt200"] as const;
export type PriceBand = (typeof priceBands)[number];

export const listingDefaultLimit = 12;
export const listingMaxLimit = 24;

/** The Início's sections (SPEC-016 S10 and §6). */
export const homeLimits = { featured: 5, upcoming: 8, recent: 4, cities: 6 } as const;
export const recentlyPublishedDays = 14;

/** A card of the site: a published event still to come, with nothing about who bought (RN-010). */
export interface ListedEventView {
  slug: string;
  name: string;
  coverUrl: string | null;
  category: EventCategoryView | null;
  startsAt: string;
  venueName: string | null;
  city: CityView | null;
  /** The lowest price on sale; null when it sold out. */
  minPriceCents: number | null;
  soldOut: boolean;
  producerName: string;
}

export interface EventListingView {
  items: ListedEventView[];
  /** Null on the last page. */
  nextCursor: string | null;
  total: number;
}

/** How many events each option brings, with the other filters applied and without its own (S7). */
export interface ListingFacetsView {
  total: number;
  when: Record<ListingPreset, number>;
  /** Only the categories with events, the most common first. */
  categories: Array<{ category: EventCategoryView; count: number }>;
  /** Every band, zero included: the site disables the empty ones. */
  prices: Array<{ band: PriceBand; count: number }>;
}

export interface CityWithEventsView extends CityView {
  count: number;
}

export interface HomeView {
  /** With a cover, the best sold of the last 7 days first, then the next ones. */
  featured: ListedEventView[];
  upcoming: ListedEventView[];
  recent: ListedEventView[];
  /** The cities with more events, with the cover of the best sold of each. */
  cities: Array<CityWithEventsView & { coverUrl: string | null }>;
}

export interface SellingTermsView {
  /** `TICKET_MIN_PRICE_CENTS`. */
  ticketMinPriceCents: number;
  /** In cents of a dollar (SPEC-011 W6). */
  withdrawalMinDollarCents: number;
  /** What a person can receive in a month, in reais at the hour's rate; null without a quotation. */
  monthlyLimitCents: number | null;
}
