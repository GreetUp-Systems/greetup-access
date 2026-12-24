import { z } from "zod";

import { listingDefaultLimit, listingMaxLimit, priceBands } from "./event-listing.types";
import { eventCategories } from "./events.types";
import { isCalendarDate, listingPresets } from "./listing-when";

// Everything arrives as text in the address of the page (SPEC-016 §6, Explorar).
const cityCode = z
  .string()
  .regex(/^[1-9]\d{6}$/)
  .transform(Number);
const calendarDate = z.string().refine(isCalendarDate);

const filters = {
  q: z.string().trim().min(1).max(80).optional(),
  city: cityCode.optional(),
  when: z.enum([...listingPresets, "range"]).optional(),
  from: calendarDate.optional(),
  to: calendarDate.optional(),
  category: z.enum(eventCategories).optional(),
  price: z.enum(priceBands).optional(),
};

/** The two days come with "range", and only with it, in order. */
function datesMatchWhen(value: {
  when?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
}): boolean {
  if (value.when !== "range") {
    return value.from === undefined && value.to === undefined;
  }
  return value.from !== undefined && value.to !== undefined && value.from <= value.to;
}

export const listingFiltersSchema = z.object(filters).strict().refine(datesMatchWhen);

export const listingQuerySchema = z
  .object({
    ...filters,
    sort: z.enum(["date", "popular"]).default("date"),
    cursor: z.string().max(200).optional(),
    limit: z
      .string()
      .regex(/^\d{1,2}$/)
      .transform(Number)
      .pipe(z.number().int().min(1).max(listingMaxLimit))
      .default(String(listingDefaultLimit)),
  })
  .strict()
  .refine(datesMatchWhen);

export const cityListingQuerySchema = z
  .object({ ...filters, query: z.string().trim().max(80).optional() })
  .omit({ city: true })
  .strict()
  .refine(datesMatchWhen);

export const homeQuerySchema = z.object({ city: cityCode.optional() }).strict();

// Two decimals are about 1 km: enough for the nearest city, and never where the person is.
const coordinate = (limit: number) =>
  z
    .string()
    .regex(/^-?\d{1,3}(?:\.\d{1,2})?$/)
    .transform(Number)
    .pipe(z.number().min(-limit).max(limit));

export const nearestCityQuerySchema = z
  .object({ lat: coordinate(90), lng: coordinate(180) })
  .strict();

export type ListingFilters = z.infer<typeof listingFiltersSchema>;
export type ListingSort = z.infer<typeof listingQuerySchema>["sort"];
