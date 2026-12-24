import type { EventListing, ListingFacets } from "../api/listing";
import { keepCity, keepPage, keptCity, keptPage, listKey } from "./list-memory";
import { noFilters } from "./listing-filters";

const listing: EventListing = { items: [], nextCursor: null, total: 0 };
const facets: ListingFacets = {
  total: 0,
  when: { today: 0, tomorrow: 0, weekend: 0, week: 0, month: 0 },
  categories: [],
  prices: [],
};
const page = (at: number) => ({ listing, facets, at, drawnAt: 1 });

it("keeps a list by its filters, and apart for each page size", () => {
  const shows = { ...noFilters, category: "shows" as const };
  keepPage(listKey(shows, 12), page(1));
  expect(keptPage(listKey({ ...shows }, 12))?.at).toBe(1);
  expect(keptPage(listKey(shows, 8))).toBeUndefined();
  expect(keptPage(listKey(noFilters, 12))).toBeUndefined();
});

it("forgets the oldest ones, and a list read again is new", () => {
  keepPage("first", page(1));
  keepPage("second", page(2));
  for (let index = 0; index < 28; index += 1) {
    keepPage(`other-${index}`, page(3));
  }
  keepPage("first", page(4));
  keepPage("one more", page(5));
  expect(keptPage("first")?.at).toBe(4);
  expect(keptPage("second")).toBeUndefined();
});

it("knows the names of the cities it has seen, without their counts", () => {
  const seen = { code: 2611606, name: "Recife", uf: "PE", count: 2 };
  keepCity(seen);
  keepCity(null);
  expect(keptCity(2611606)).toEqual({ code: 2611606, name: "Recife", uf: "PE" });
  expect(keptCity(3550308)).toBeNull();
  expect(keptCity(null)).toBeNull();
});
