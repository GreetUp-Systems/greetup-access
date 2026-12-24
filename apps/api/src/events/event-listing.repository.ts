import { Prisma, PrismaService } from "@access/database";
import { Injectable } from "@nestjs/common";

import { type PriceBand } from "./event-listing.types";
import { type EventCategoryView } from "./events.types";
import { type InstantRange, type ListingPreset, listingPresets } from "./listing-when";

/** What the site filters by, already in instants. */
export interface ListingFilter {
  text?: string | undefined;
  cityCode?: number | undefined;
  range?: InstantRange | undefined;
  category?: EventCategoryView | undefined;
  price?: PriceBand | undefined;
}

export interface ListedEventRecord {
  id: string;
  slug: string;
  name: string;
  coverKey: string | null;
  category: EventCategoryView | null;
  startsAt: Date;
  venueName: string | null;
  cityCode: number | null;
  cityName: string | null;
  cityUf: string | null;
  producerName: string;
  minPriceCents: number | null;
  soldOut: boolean;
  recentTickets: number;
}

export interface CityCountRecord {
  ibgeCode: number;
  name: string;
  uf: string;
  count: number;
}

/** The last event of a page, by the order of the listing. */
export interface ListingPosition {
  id: string;
  startsAt: Date;
  recentTickets: number;
}

const priceLimits: Record<PriceBand, Prisma.Sql> = {
  lt100: Prisma.sql`l."minPriceCents" <= 10000`,
  "100to200": Prisma.sql`l."minPriceCents" > 10000 AND l."minPriceCents" <= 20000`,
  gt200: Prisma.sql`l."minPriceCents" > 20000`,
};

/**
 * The public listing (SPEC-016 §8), read without user context: `events_public_read` applies, and the
 * numbers of sales come aggregated from public_listing_numbers(). Only published events still to come
 * are listed (S9).
 */
@Injectable()
export class EventListingRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(
    filter: ListingFilter,
    sort: "date" | "popular",
    after: ListingPosition | null,
    limit: number,
    now: Date,
  ): Promise<ListedEventRecord[]> {
    const position =
      after === null
        ? Prisma.sql`TRUE`
        : sort === "date"
          ? Prisma.sql`(l."startsAt", l."id") > (${after.startsAt}::timestamptz, ${after.id}::uuid)`
          : Prisma.sql`(-l."recentTickets", l."startsAt", l."id")
              > (${-after.recentTickets}::integer, ${after.startsAt}::timestamptz, ${after.id}::uuid)`;
    const order =
      sort === "date"
        ? Prisma.sql`l."startsAt", l."id"`
        : Prisma.sql`l."recentTickets" DESC, l."startsAt", l."id"`;
    return this.prisma.$queryRaw<ListedEventRecord[]>`
      WITH ${this.listed(now)}
      SELECT ${this.columns} FROM listed l
      WHERE ${this.matching(filter)} AND ${position}
      ORDER BY ${order}
      LIMIT ${limit}
    `;
  }

  async count(filter: ListingFilter, now: Date): Promise<number> {
    const [row] = await this.prisma.$queryRaw<Array<{ count: number }>>`
      WITH ${this.listed(now)}
      SELECT COUNT(*)::integer AS "count" FROM listed l WHERE ${this.matching(filter)}
    `;
    return row?.count ?? 0;
  }

  /** The events of each preset; `filter` comes without a range. */
  async countByWhen(
    filter: ListingFilter,
    ranges: Record<ListingPreset, InstantRange>,
    now: Date,
  ): Promise<Record<ListingPreset, number>> {
    const counts = listingPresets.map(
      (preset) => Prisma.sql`
        COUNT(*) FILTER (
          WHERE l."startsAt" >= ${ranges[preset].from}::timestamptz
            AND l."startsAt" < ${ranges[preset].to}::timestamptz
        )::integer AS ${Prisma.raw(`"${preset}"`)}`,
    );
    const [row] = await this.prisma.$queryRaw<Array<Record<ListingPreset, number>>>`
      WITH ${this.listed(now)}
      SELECT ${Prisma.join(counts)} FROM listed l WHERE ${this.matching(filter)}
    `;
    return row ?? { today: 0, tomorrow: 0, weekend: 0, week: 0, month: 0 };
  }

  countByCategory(
    filter: ListingFilter,
    now: Date,
  ): Promise<Array<{ category: EventCategoryView; count: number }>> {
    return this.prisma.$queryRaw`
      WITH ${this.listed(now)}
      SELECT l."category", COUNT(*)::integer AS "count" FROM listed l
      WHERE ${this.matching(filter)} AND l."category" IS NOT NULL
      GROUP BY l."category"
      ORDER BY "count" DESC, l."category"
    `;
  }

  async countByPrice(filter: ListingFilter, now: Date): Promise<Record<PriceBand, number>> {
    const [row] = await this.prisma.$queryRaw<Array<Record<PriceBand, number>>>`
      WITH ${this.listed(now)}
      SELECT
        COUNT(*) FILTER (WHERE ${priceLimits.lt100})::integer AS "lt100",
        COUNT(*) FILTER (WHERE ${priceLimits["100to200"]})::integer AS "100to200",
        COUNT(*) FILTER (WHERE ${priceLimits.gt200})::integer AS "gt200"
      FROM listed l WHERE ${this.matching(filter)}
    `;
    return row ?? { lt100: 0, "100to200": 0, gt200: 0 };
  }

  /**
   * The cities with events, the ones with more first; with part of a name, by name. The term is
   * already normalized as `cities.search_name` is.
   */
  countByCity(
    filter: ListingFilter,
    term: string | null,
    limit: number,
    now: Date,
  ): Promise<CityCountRecord[]> {
    const named = term === null ? Prisma.sql`TRUE` : Prisma.sql`c."search_name" LIKE ${like(term)}`;
    const order =
      term === null
        ? Prisma.sql`"count" DESC, c."search_name", c."uf"`
        : Prisma.sql`c."search_name", c."uf"`;
    return this.prisma.$queryRaw<CityCountRecord[]>`
      WITH ${this.listed(now)}
      SELECT c."ibge_code" AS "ibgeCode", c."name", c."uf", COUNT(*)::integer AS "count"
      FROM listed l
      JOIN "cities" c ON c."ibge_code" = l."cityCode"
      WHERE ${this.matching(filter)} AND ${named}
      GROUP BY c."ibge_code"
      ORDER BY ${order}
      LIMIT ${limit}
    `;
  }

  /** The city with events whose seat is nearest to the point, over the sphere. */
  async nearestCity(
    latitude: number,
    longitude: number,
    now: Date,
  ): Promise<CityCountRecord | null> {
    const [row] = await this.prisma.$queryRaw<CityCountRecord[]>`
      WITH ${this.listed(now)}
      SELECT c."ibge_code" AS "ibgeCode", c."name", c."uf", COUNT(*)::integer AS "count"
      FROM listed l
      JOIN "cities" c ON c."ibge_code" = l."cityCode"
      GROUP BY c."ibge_code"
      ORDER BY
        POWER(SIN(RADIANS(c."latitude" - ${latitude}::float8) / 2), 2)
          + COS(RADIANS(${latitude}::float8)) * COS(RADIANS(c."latitude"))
          * POWER(SIN(RADIANS(c."longitude" - ${longitude}::float8) / 2), 2),
        c."ibge_code"
      LIMIT 1
    `;
    return row ?? null;
  }

  /** With a cover: the best sold of the last 7 days first, and the next ones after them (S10). */
  featured(cityCode: number | undefined, limit: number, now: Date): Promise<ListedEventRecord[]> {
    return this.prisma.$queryRaw<ListedEventRecord[]>`
      WITH ${this.listed(now)}
      SELECT ${this.columns} FROM listed l
      WHERE ${this.matching({ cityCode })} AND l."coverKey" IS NOT NULL
      ORDER BY l."recentTickets" DESC, l."startsAt", l."id"
      LIMIT ${limit}
    `;
  }

  recentlyPublished(
    cityCode: number | undefined,
    since: Date,
    limit: number,
    now: Date,
  ): Promise<ListedEventRecord[]> {
    return this.prisma.$queryRaw<ListedEventRecord[]>`
      WITH ${this.listed(now)}
      SELECT ${this.columns} FROM listed l
      WHERE ${this.matching({ cityCode })}
        AND l."publishedAt" >= (${since}::timestamptz AT TIME ZONE 'UTC')
      ORDER BY l."publishedAt" DESC, l."id"
      LIMIT ${limit}
    `;
  }

  /** The cover of the best sold event of each city, among the ones with a cover. */
  async coverByCity(cityCodes: number[], now: Date): Promise<Map<number, string>> {
    if (cityCodes.length === 0) {
      return new Map();
    }
    const rows = await this.prisma.$queryRaw<Array<{ cityCode: number; coverKey: string }>>`
      WITH ${this.listed(now)}
      SELECT DISTINCT ON (l."cityCode") l."cityCode", l."coverKey" FROM listed l
      WHERE l."cityCode" IN (${Prisma.join(cityCodes)}) AND l."coverKey" IS NOT NULL
      ORDER BY l."cityCode", l."recentTickets" DESC, l."startsAt", l."id"
    `;
    return new Map(rows.map((row) => [row.cityCode, row.coverKey]));
  }

  private readonly columns = Prisma.sql`
    l."id", l."slug", l."name", l."coverKey", l."category", l."startsAt", l."venueName",
    l."cityCode", l."cityName", l."cityUf", l."producerName", l."minPriceCents", l."soldOut",
    l."recentTickets"`;

  private listed(now: Date): Prisma.Sql {
    return Prisma.sql`listed AS (
      SELECT
        e."id", e."slug", e."name", e."cover_key" AS "coverKey", e."category"::text AS "category",
        e."starts_at" AS "startsAt", e."published_at" AS "publishedAt",
        e."venue_name" AS "venueName", e."city_code" AS "cityCode", c."name" AS "cityName",
        c."uf" AS "cityUf", p."display_name" AS "producerName",
        n."listing_min_price_cents" AS "minPriceCents", n."listing_sold_out" AS "soldOut",
        n."listing_recent_tickets" AS "recentTickets"
      FROM public_listing_numbers(${now}::timestamptz) n
      JOIN "events" e ON e."id" = n."listing_event_id"
      JOIN "producer_profiles" p ON p."id" = e."producer_id"
      LEFT JOIN "cities" c ON c."ibge_code" = e."city_code"
      WHERE e."status" = 'published' AND e."starts_at" > ${now}::timestamptz
    )`;
  }

  private matching(filter: ListingFilter): Prisma.Sql {
    const conditions = [Prisma.sql`TRUE`];
    if (filter.text !== undefined) {
      const term = like(filter.text);
      conditions.push(Prisma.sql`(
        unaccent(l."name") ILIKE unaccent(${term})
        OR unaccent(l."venueName") ILIKE unaccent(${term})
        OR unaccent(l."cityName") ILIKE unaccent(${term})
        OR unaccent(l."producerName") ILIKE unaccent(${term})
      )`);
    }
    if (filter.cityCode !== undefined) {
      conditions.push(Prisma.sql`l."cityCode" = ${filter.cityCode}`);
    }
    if (filter.range !== undefined) {
      conditions.push(Prisma.sql`l."startsAt" >= ${filter.range.from}::timestamptz
        AND l."startsAt" < ${filter.range.to}::timestamptz`);
    }
    if (filter.category !== undefined) {
      conditions.push(Prisma.sql`l."category" = ${filter.category}`);
    }
    if (filter.price !== undefined) {
      conditions.push(priceLimits[filter.price]);
    }
    return Prisma.join(conditions, " AND ");
  }
}

/** "Contains", with the wildcards of what the person typed taken as text. */
function like(term: string): string {
  return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}
