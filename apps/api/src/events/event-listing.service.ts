import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { z } from "zod";

import { normalizeCityName } from "../cities/cities.service";
import { COVER_STORAGE, type CoverStorage } from "../common/storage/cover-storage.types";
import {
  type CityCountRecord,
  EventListingRepository,
  type ListedEventRecord,
  type ListingFilter,
  type ListingPosition,
} from "./event-listing.repository";
import {
  cityListingQuerySchema,
  homeQuerySchema,
  listingFiltersSchema,
  type ListingFilters,
  listingQuerySchema,
  nearestCityQuerySchema,
} from "./event-listing.schemas";
import {
  type CityWithEventsView,
  type EventListingView,
  homeLimits,
  type HomeView,
  type ListedEventView,
  type ListingFacetsView,
  priceBands,
  recentlyPublishedDays,
} from "./event-listing.types";
import { dayRange, type ListingPreset, listingPresets, presetRange } from "./listing-when";

const cityListLimit = 100;

// The order of the page and the last event of it. Opaque to the site, which only sends it back.
const cursorSchema = z
  .object({ id: z.string().uuid(), s: z.string().datetime(), r: z.number().int().min(0) })
  .strict();

export function writeCursor(position: ListingPosition): string {
  const { id, startsAt, recentTickets } = position;
  return Buffer.from(JSON.stringify({ id, s: startsAt.toISOString(), r: recentTickets })).toString(
    "base64url",
  );
}

export function readCursor(cursor: string): ListingPosition | null {
  try {
    const result = cursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")),
    );
    return result.success
      ? { id: result.data.id, startsAt: new Date(result.data.s), recentTickets: result.data.r }
      : null;
  } catch {
    return null;
  }
}

/** The site's listing: search, filters with their counts, cities and the Início (SPEC-016 §8). */
@Injectable()
export class EventListingService {
  constructor(
    private readonly listing: EventListingRepository,
    @Inject(COVER_STORAGE) private readonly coverStorage: CoverStorage | null,
  ) {}

  async list(query: unknown, now = new Date()): Promise<EventListingView> {
    const { sort, cursor, limit, ...filters } = this.parse(listingQuerySchema, query);
    const after = cursor === undefined ? null : readCursor(cursor);
    if (cursor !== undefined && after === null) {
      throw this.invalidQuery();
    }
    const filter = this.toFilter(filters, now);
    // One more than asked says whether there is a next page.
    const [events, total] = await Promise.all([
      this.listing.list(filter, sort, after, limit + 1, now),
      this.listing.count(filter, now),
    ]);
    const items = events.slice(0, limit);
    const last = items[items.length - 1];
    return {
      items: items.map((event) => this.toView(event)),
      nextCursor: events.length > limit && last !== undefined ? writeCursor(last) : null,
      total,
    };
  }

  async facets(query: unknown, now = new Date()): Promise<ListingFacetsView> {
    const filter = this.toFilter(this.parse(listingFiltersSchema, query), now);
    const ranges = Object.fromEntries(
      listingPresets.map((preset) => [preset, presetRange(preset, now)]),
    ) as Record<ListingPreset, ReturnType<typeof presetRange>>;
    // Each one counts with the other filters applied and without its own (S7).
    const [total, when, categories, prices] = await Promise.all([
      this.listing.count(filter, now),
      this.listing.countByWhen({ ...filter, range: undefined }, ranges, now),
      this.listing.countByCategory({ ...filter, category: undefined }, now),
      this.listing.countByPrice({ ...filter, price: undefined }, now),
    ]);
    return {
      total,
      when,
      categories,
      prices: priceBands.map((band) => ({ band, count: prices[band] })),
    };
  }

  async cities(query: unknown, now = new Date()): Promise<CityWithEventsView[]> {
    const { query: name, ...filters } = this.parse(cityListingQuerySchema, query);
    const term = name === undefined ? "" : normalizeCityName(name);
    const cities = await this.listing.countByCity(
      this.toFilter(filters, now),
      term === "" ? null : term,
      cityListLimit,
      now,
    );
    return cities.map((city) => this.toCityView(city));
  }

  async nearestCity(
    query: unknown,
    now = new Date(),
  ): Promise<{ city: CityWithEventsView | null }> {
    const { lat, lng } = this.parse(nearestCityQuerySchema, query);
    const city = await this.listing.nearestCity(lat, lng, now);
    return { city: city === null ? null : this.toCityView(city) };
  }

  async home(query: unknown, now = new Date()): Promise<HomeView> {
    const { city: cityCode } = this.parse(homeQuerySchema, query);
    const since = new Date(now.getTime() - recentlyPublishedDays * 86_400_000);
    const [featured, upcoming, recent, cities] = await Promise.all([
      this.listing.featured(cityCode, homeLimits.featured, now),
      this.listing.list({ cityCode }, "date", null, homeLimits.upcoming, now),
      this.listing.recentlyPublished(cityCode, since, homeLimits.recent, now),
      // The cities are always the whole country's: they are how to go to another one.
      this.listing.countByCity({}, null, homeLimits.cities, now),
    ]);
    const covers = await this.listing.coverByCity(
      cities.map((city) => city.ibgeCode),
      now,
    );
    return {
      featured: featured.map((event) => this.toView(event)),
      upcoming: upcoming.map((event) => this.toView(event)),
      recent: recent.map((event) => this.toView(event)),
      cities: cities.map((city) => ({
        ...this.toCityView(city),
        coverUrl: this.coverUrl(covers.get(city.ibgeCode) ?? null),
      })),
    };
  }

  private toFilter(
    filters: Omit<ListingFilters, "city"> & { city?: number | undefined },
    now: Date,
  ): ListingFilter {
    const { q, city, when, from, to, category, price } = filters;
    return {
      text: q,
      cityCode: city,
      range:
        when === undefined
          ? undefined
          : when === "range"
            ? // The schema only lets "range" through with both days.
              dayRange(from!, to!)
            : presetRange(when, now),
      category,
      price,
    };
  }

  private parse<Output>(schema: z.ZodType<Output, z.ZodTypeDef, unknown>, query: unknown): Output {
    const result = schema.safeParse(query);
    if (!result.success) {
      throw this.invalidQuery();
    }
    return result.data;
  }

  private invalidQuery(): BadRequestException {
    return new BadRequestException({
      code: "invalid_listing_query",
      message: "The query is invalid.",
    });
  }

  private toCityView(city: CityCountRecord): CityWithEventsView {
    return { code: city.ibgeCode, name: city.name, uf: city.uf, count: city.count };
  }

  private coverUrl(coverKey: string | null): string | null {
    return coverKey === null || this.coverStorage === null
      ? null
      : this.coverStorage.publicUrl(coverKey);
  }

  private toView(event: ListedEventRecord): ListedEventView {
    return {
      slug: event.slug,
      name: event.name,
      coverUrl: this.coverUrl(event.coverKey),
      category: event.category,
      startsAt: event.startsAt.toISOString(),
      venueName: event.venueName,
      city:
        event.cityCode === null || event.cityName === null || event.cityUf === null
          ? null
          : { code: event.cityCode, name: event.cityName, uf: event.cityUf },
      minPriceCents: event.minPriceCents,
      soldOut: event.soldOut,
      producerName: event.producerName,
    };
  }
}
