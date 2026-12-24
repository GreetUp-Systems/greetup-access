import { type EventCategory, eventCategories } from "../api/producer";
import type { PriceBand } from "../api/listing";
import { categoryLabels } from "../event-categories";
import { brasiliaDay, formatShortDayMonth } from "../format";

// The filters of the event list, in the Início and the Explorar (SPEC-016 §6), and the page's address
// they live in, so a link or a way back shows the same result.

export type ListingWhen = "today" | "tomorrow" | "weekend" | "week" | "month" | "range";
export type ListingSort = "date" | "popular";

export interface ListingFilters {
  q: string | null;
  /** IBGE code. */
  city: number | null;
  when: ListingWhen | null;
  /** Calendar days of Brasília (YYYY-MM-DD), with `when` = "range" only. */
  from: string | null;
  to: string | null;
  category: EventCategory | null;
  price: PriceBand | null;
  sort: ListingSort;
}

export const noFilters: ListingFilters = {
  q: null,
  city: null,
  when: null,
  from: null,
  to: null,
  category: null,
  price: null,
  sort: "date",
};

/** The dates of the row, in order; "Escolher datas" stays in the Filtros (S28). */
export const whenLabels: Record<Exclude<ListingWhen, "range">, string> = {
  today: "Hoje",
  tomorrow: "Amanhã",
  weekend: "Este fim de semana",
  week: "Esta semana",
  month: "Este mês",
};
export const whenPresets = Object.keys(whenLabels) as Array<Exclude<ListingWhen, "range">>;

export const priceLabels: Record<PriceBand, string> = {
  lt100: "Até R$ 100",
  "100to200": "R$ 100 a R$ 200",
  gt200: "Acima de R$ 200",
};
export const priceBands = Object.keys(priceLabels) as PriceBand[];

/** The API's limit for the search. */
export const searchMaxLength = 80;

type Params = Record<string, string | string[] | undefined>;

function isDay(value: string | undefined): value is string {
  if (value === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const oneOf = <T extends string>(options: readonly T[], value: string | undefined): T | null =>
  options.find((option) => option === value) ?? null;

/** The filters of an address. What is not valid is left out, not an error: links get cut. */
export function parseFilters(params: URLSearchParams | Params): ListingFilters {
  const read = (name: string): string | undefined => {
    if (params instanceof URLSearchParams) {
      return params.get(name) ?? undefined;
    }
    const value = params[name];
    return Array.isArray(value) ? value[0] : value;
  };
  const q = (read("q") ?? "").trim().slice(0, searchMaxLength).trim();
  const city = read("city") ?? "";
  const from = read("from");
  const to = read("to");
  const range = read("when") === "range" && isDay(from) && isDay(to) && from <= to;
  return {
    q: q === "" ? null : q,
    city: /^[1-9]\d{6}$/.test(city) ? Number(city) : null,
    when: range ? "range" : oneOf(whenPresets, read("when")),
    from: range ? from : null,
    to: range ? to : null,
    category: oneOf(eventCategories, read("category")),
    price: oneOf(priceBands, read("price")),
    sort: read("sort") === "popular" ? "popular" : "date",
  };
}

/** The filters as a query, of the API and of the page: only what was chosen, in a fixed order. */
export function filtersQuery(filters: ListingFilters): URLSearchParams {
  const query = new URLSearchParams();
  const { q, city, when, from, to, category, price, sort } = filters;
  const entries = { q, city, when, from, to, category, price };
  for (const [name, value] of Object.entries(entries)) {
    if (value !== null) {
      query.set(name, String(value));
    }
  }
  if (sort !== "date") {
    query.set("sort", sort);
  }
  return query;
}

function href(path: string, query: URLSearchParams): string {
  const text = query.toString();
  return text === "" ? path : `${path}?${text}`;
}

export function exploreHref(filters: ListingFilters): string {
  return href("/explore", filtersQuery(filters));
}

/** The Início keeps the filters too, but not the city, which is of the whole site (S31). */
export function homeHref(filters: ListingFilters): string {
  return href("/", filtersQuery({ ...filters, city: null, q: null }));
}

/** The dates without the preset or the interval, for the next choice. */
export function withWhen(
  filters: ListingFilters,
  when: Exclude<ListingWhen, "range"> | null,
): ListingFilters {
  return { ...filters, when, from: null, to: null };
}

export function withRange(filters: ListingFilters, from: string, to: string): ListingFilters {
  return { ...filters, when: "range", from, to };
}

/** "Limpar", in the Filtros: the city, the search and the order are chosen elsewhere. */
export function clearedFilters(filters: ListingFilters): ListingFilters {
  return { ...withWhen(filters, null), category: null, price: null };
}

/** How many filters the button of the Filtros counts: those the row of dates does not show. */
export function filterCount(filters: ListingFilters): number {
  return Number(filters.category !== null) + Number(filters.price !== null);
}

/** "10 out", or "10 out a 12 out". */
export function rangeLabel(from: string, to: string): string {
  const first = formatShortDayMonth(brasiliaDay(from));
  return from === to ? first : `${first} a ${formatShortDayMonth(brasiliaDay(to))}`;
}

export function eventCount(count: number): string {
  return count === 1 ? "1 evento" : `${count.toLocaleString("pt-BR")} eventos`;
}

function whenWords(filters: ListingFilters): string {
  const { when, from, to } = filters;
  if (when === null) {
    return "";
  }
  if (when === "range") {
    return from === null || to === null
      ? ""
      : ` ${from === to ? "em" : "de"} ${rangeLabel(from, to)}`;
  }
  const label = whenLabels[when];
  return ` ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

const categoryWords = (category: EventCategory): string =>
  category === "kids" ? "infantil" : `de ${categoryLabels[category].toLowerCase()}`;

/** "Nenhum evento de shows hoje em Recife, PE para “jazz”"; `inCity` is "em Recife, PE". */
export function emptyTitle(filters: ListingFilters, inCity: string | null): string {
  const category = filters.category === null ? "" : ` ${categoryWords(filters.category)}`;
  const where = inCity === null ? "" : ` ${inCity}`;
  const search = filters.q === null ? "" : ` para “${filters.q}”`;
  return `Nenhum evento${category}${whenWords(filters)}${where}${search}`;
}

export interface Suggestion {
  kind: "date" | "city" | "filter" | "search";
  label: string;
  filters: ListingFilters;
}

/**
 * What to try when nothing was found (S7), the closest to the search first: each takes one filter
 * out, or opens the date to the weekend. The page shows the first two that have events.
 */
export function suggestions(filters: ListingFilters, inCity: string | null): Suggestion[] {
  const where = inCity === null ? "" : ` ${inCity}`;
  const list: Suggestion[] = [];
  if (filters.when !== null) {
    if (filters.when === "today" || filters.when === "tomorrow") {
      list.push({
        kind: "date",
        label: `Este fim de semana${where}`,
        filters: withWhen(filters, "weekend"),
      });
    }
    list.push({ kind: "date", label: `Qualquer data${where}`, filters: withWhen(filters, null) });
  }
  if (filters.city !== null) {
    const when = whenWords(filters).trim();
    list.push({
      kind: "city",
      label:
        when === ""
          ? "Todo o Brasil"
          : `${when.charAt(0).toUpperCase()}${when.slice(1)} em todo o Brasil`,
      filters: { ...filters, city: null },
    });
  }
  if (filters.category !== null) {
    list.push({
      kind: "filter",
      label: `Todas as categorias${where}`,
      filters: { ...filters, category: null },
    });
  }
  if (filters.price !== null) {
    list.push({
      kind: "filter",
      label: `Qualquer preço${where}`,
      filters: { ...filters, price: null },
    });
  }
  if (filters.q !== null) {
    list.push({
      kind: "search",
      label: "Tudo que está à venda",
      filters: { ...noFilters, sort: filters.sort },
    });
  }
  return list;
}
