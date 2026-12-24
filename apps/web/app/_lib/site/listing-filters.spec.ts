import {
  clearedFilters,
  emptyTitle,
  eventCount,
  exploreHref,
  filterCount,
  filtersQuery,
  homeHref,
  type ListingFilters,
  noFilters,
  parseFilters,
  rangeLabel,
  suggestions,
  withRange,
  withWhen,
} from "./listing-filters";

const filters = (overrides: Partial<ListingFilters>): ListingFilters => ({
  ...noFilters,
  ...overrides,
});
const everything = filters({
  q: "jazz & soul",
  city: 3550308,
  when: "range",
  from: "2026-10-10",
  to: "2026-10-12",
  category: "shows",
  price: "lt100",
  sort: "popular",
});

describe("the address of the Explorar", () => {
  it("goes and comes back with every filter", () => {
    const href = exploreHref(everything);
    expect(href).toBe(
      "/explore?q=jazz+%26+soul&city=3550308&when=range&from=2026-10-10&to=2026-10-12&category=shows&price=lt100&sort=popular",
    );
    expect(parseFilters(new URL(href, "http://site").searchParams)).toEqual(everything);
  });

  it("is short without filters, and by date without saying so", () => {
    expect(exploreHref(noFilters)).toBe("/explore");
    expect(exploreHref(filters({ when: "today" }))).toBe("/explore?when=today");
    expect(filtersQuery(noFilters).toString()).toBe("");
  });

  it("leaves out what is not valid", () => {
    expect(
      parseFilters({
        q: "   ",
        city: "São Paulo",
        when: "yesterday",
        category: "raves",
        price: "cheap",
        sort: "random",
        page: "2",
      }),
    ).toEqual(noFilters);
    expect(parseFilters({ city: ["2611606", "1"] }).city).toBe(2611606);
    expect(parseFilters({ q: "a".repeat(200) }).q).toHaveLength(80);
  });

  it("takes the days only as a whole interval", () => {
    for (const params of [
      { when: "range" },
      { when: "range", from: "2026-10-12", to: "2026-10-10" },
      { when: "range", from: "2026-02-30", to: "2026-03-01" },
      { when: "range", from: "2026-10-10" },
    ]) {
      expect(parseFilters(params)).toEqual(noFilters);
    }
    expect(parseFilters({ when: "today", from: "2026-10-10", to: "2026-10-12" })).toEqual(
      filters({ when: "today" }),
    );
  });
});

it("keeps the city and the search out of the Início's address", () => {
  expect(homeHref(filters({ city: 3550308, q: "jazz" }))).toBe("/");
  expect(homeHref(filters({ city: 3550308, category: "food" }))).toBe("/?category=food");
});

it("changes the dates as one choice", () => {
  expect(withWhen(everything, "week")).toMatchObject({ when: "week", from: null, to: null });
  expect(withRange(noFilters, "2026-10-10", "2026-10-12")).toMatchObject({
    when: "range",
    from: "2026-10-10",
    to: "2026-10-12",
  });
});

it("clears what the Filtros choose, and nothing else", () => {
  expect(clearedFilters(everything)).toEqual(
    filters({ q: "jazz & soul", city: 3550308, sort: "popular" }),
  );
});

it("counts the filters the row of dates does not show", () => {
  expect(filterCount(noFilters)).toBe(0);
  expect(filterCount(filters({ when: "today", category: "shows" }))).toBe(1);
  expect(filterCount(everything)).toBe(2);
});

it("writes counts and intervals", () => {
  expect(eventCount(1)).toBe("1 evento");
  expect(eventCount(0)).toBe("0 eventos");
  expect(eventCount(1348)).toBe("1.348 eventos");
  expect(rangeLabel("2026-10-10", "2026-10-12")).toBe("10 out a 12 out");
  expect(rangeLabel("2026-10-10", "2026-10-10")).toBe("10 out");
});

describe("no result", () => {
  it("says what was looked for", () => {
    expect(emptyTitle(noFilters, null)).toBe("Nenhum evento");
    expect(emptyTitle(filters({ when: "today" }), "em Recife, PE")).toBe(
      "Nenhum evento hoje em Recife, PE",
    );
    expect(emptyTitle(filters({ when: "weekend", category: "kids", q: "circo" }), null)).toBe(
      "Nenhum evento infantil este fim de semana para “circo”",
    );
    expect(emptyTitle(withRange(noFilters, "2026-10-10", "2026-10-12"), null)).toBe(
      "Nenhum evento de 10 out a 12 out",
    );
    expect(emptyTitle(withRange(noFilters, "2026-10-10", "2026-10-10"), null)).toBe(
      "Nenhum evento em 10 out",
    );
  });

  it("suggests taking one filter out, the date first", () => {
    const recife = filters({ when: "today", city: 2611606 });
    expect(suggestions(recife, "em Recife, PE").map(({ label }) => label)).toEqual([
      "Este fim de semana em Recife, PE",
      "Qualquer data em Recife, PE",
      "Hoje em todo o Brasil",
    ]);
    expect(suggestions(recife, "em Recife, PE")[2]?.filters).toEqual(filters({ when: "today" }));
  });

  it("suggests the rest of the filters, and everything after a search", () => {
    expect(suggestions(everything, "em São Paulo, SP").map(({ label }) => label)).toEqual([
      "Qualquer data em São Paulo, SP",
      "De 10 out a 12 out em todo o Brasil",
      "Todas as categorias em São Paulo, SP",
      "Qualquer preço em São Paulo, SP",
      "Tudo que está à venda",
    ]);
    expect(suggestions(everything, "em São Paulo, SP").at(-1)?.filters).toEqual(
      filters({ sort: "popular" }),
    );
    expect(suggestions(noFilters, null)).toEqual([]);
  });
});
