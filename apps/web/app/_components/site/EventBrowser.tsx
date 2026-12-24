"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import {
  Category,
  CategoryCount,
  CategoryIcon,
  CategoryLabel,
} from "@access/ui/components/category";
import { ChoiceRow, ChoiceRowItem } from "@access/ui/components/choice-row";
import { MotionGrid } from "@access/ui/components/motion-grid";
import { cn } from "@access/ui/lib/utils";
import { ArrowRight, ArrowUpDown, ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import type { ListingFacets } from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { eventCategories } from "../../_lib/api/producer";
import { categoryIcons, categoryLabels } from "../../_lib/event-categories";
import { siteCityLabel } from "../../_lib/site/city";
import {
  eventCount,
  exploreHref,
  type ListingFilters,
  rangeLabel,
  whenLabels,
  whenPresets,
  withWhen,
} from "../../_lib/site/listing-filters";
import { useCountUp } from "../../_lib/use-count-up";
import { CityPicker } from "./CityPicker";
import { EmptyResult } from "./EmptyResult";
import { EventTile, type OpenEvent } from "./EventTile";
import { FiltersButton } from "./FiltersButton";
import type { EventList } from "./useEventList";

interface EventBrowserProps {
  list: EventList;
  city: City | null;
  onCity: (city: City | null) => void;
  /** Applies filters that may bring another city with them (the suggestions of an empty list). */
  onFilters: (filters: ListingFilters) => void;
  onOpen: OpenEvent;
  /** The Início shows a few cards and leads to the Explorar, which shows them all. */
  place: "home" | "explore";
}

/**
 * Figma: Eventos na cidade (325:296 on the desktop, 327:817 on the phone), the list of the Início and
 * of the Explorar (355:1759, 358:2380): the city as a title that changes it, the count, the
 * categories and the dates that filter right there, the order and the Filtros, and the events.
 * SPEC-016 S27.
 */
export function EventBrowser({ list, city, onCity, onFilters, onOpen, place }: EventBrowserProps) {
  const { filters, page, status, change } = list;
  const Heading = place === "home" ? "h2" : "h1";
  const items = page?.listing.items ?? [];
  const total = page?.listing.total ?? 0;
  const rowOnPhone = place === "explore";

  return (
    <section
      id="eventos"
      aria-labelledby="eventos-titulo"
      className="flex scroll-mt-20 flex-col gap-4 md:gap-6"
    >
      <div className="flex flex-col gap-1">
        <Heading
          id="eventos-titulo"
          className="flex flex-col gap-1 type-heading-h2 text-text-primary md:flex-row md:flex-wrap md:items-baseline md:gap-x-2"
        >
          <span className="type-body-m text-text-secondary md:type-heading-h2 md:text-text-primary">
            Eventos em
          </span>
          <CityPicker city={city} filters={filters} onChoose={onCity}>
            <button
              type="button"
              className="flex w-fit max-w-full cursor-pointer items-center gap-1 rounded-sm text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent md:text-text-accent"
            >
              <span className="truncate">
                {city === null ? (
                  <>
                    <span className="md:hidden">Todo</span>
                    <span className="hidden md:inline">todo</span> o Brasil
                  </>
                ) : (
                  siteCityLabel(city)
                )}
              </span>
              <ChevronDown aria-hidden className="size-icon-lg shrink-0 text-icon-accent" />
            </button>
          </CityPicker>
        </Heading>
        <Count list={list} total={total} />
      </div>

      <Categories facets={page?.facets ?? null} filters={filters} onChange={change} />

      <div className="-mx-4 scroll-row items-center gap-2 px-4 py-1 md:mx-0 md:px-0">
        <Dates facets={page?.facets ?? null} filters={filters} onChange={change} />
        <Button
          variant="secondary"
          className="md:ml-auto"
          iconLeft={<ArrowUpDown aria-hidden />}
          aria-label={`Ordenar por: ${filters.sort === "date" ? "Data" : "Mais vendidos"}`}
          onClick={() => change({ ...filters, sort: filters.sort === "date" ? "popular" : "date" })}
        >
          {filters.sort === "date" ? "Data" : "Mais vendidos"}
        </Button>
        <FiltersButton
          className="order-first md:order-none"
          filters={filters}
          facets={page?.facets ?? null}
          onChange={change}
        />
      </div>

      {status === "failed" ? (
        <Alert tone="danger" className="md:max-w-content-column">
          <AlertTitle>Não conseguimos carregar os eventos</AlertTitle>
          <AlertDescription>Confira a internet e tente de novo.</AlertDescription>
          <Button variant="secondary" size="s" className="mt-2" onClick={list.retry}>
            Tentar de novo
          </Button>
        </Alert>
      ) : null}

      <div>
        <MotionGrid
          ids={items.map((event) => event.slug)}
          aria-label="Eventos"
          aria-busy={status === "loading" || undefined}
          className={cn(
            "showcase-grid transition-opacity duration-(--duration-troca) aria-busy:opacity-70 md:gap-x-6 md:gap-y-10",
            rowOnPhone ? "gap-4" : "gap-8",
          )}
        >
          {items.map((event, index) => (
            <li key={event.slug} data-motion-id={event.slug} className="grid">
              <EventTile
                event={event}
                onOpen={onOpen}
                origin="list"
                rowOnPhone={rowOnPhone}
                lazy={index > 3}
              />
            </li>
          ))}
        </MotionGrid>
        {page !== null && items.length === 0 && status === "ready" ? (
          <EmptyResult filters={filters} city={city} onApply={onFilters} />
        ) : null}
      </div>

      {items.length === 0 ? null : place === "home" ? (
        <MoreLink total={total} shown={items.length} filters={filters} />
      ) : (
        <LoadMore list={list} shown={items.length} total={total} />
      )}
    </section>
  );
}

function Count({ list, total }: { list: EventList; total: number }) {
  const shown = useCountUp(total);
  const { filters, page, change } = list;
  if (page === null) {
    return null;
  }
  const search = filters.q === null ? "" : ` para “${filters.q}”`;
  return (
    <p className="flex flex-wrap items-center gap-x-2 type-body-m text-text-tertiary">
      {/* Read once, when it arrives: not every number on the way. */}
      <span role="status" className="sr-only">
        {total === 0 ? "Nenhum evento com esses filtros" : `${eventCount(total)} à venda${search}`}
      </span>
      <span aria-hidden className="tabular-nums">
        {total === 0 ? "Nenhum evento com esses filtros" : `${eventCount(shown)} à venda${search}`}
      </span>
      {filters.q === null ? null : (
        <button
          type="button"
          onClick={() => change({ ...filters, q: null })}
          className="cursor-pointer rounded-sm type-body-m-strong text-text-primary underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
        >
          Limpar busca
        </button>
      )}
    </p>
  );
}

interface FilterRowProps {
  facets: ListingFacets | null;
  filters: ListingFilters;
  onChange: (filters: ListingFilters) => void;
}

/** Only the categories with events, and the chosen one; a second touch takes it out. */
function Categories({ facets, filters, onChange }: FilterRowProps) {
  const counts = new Map(facets?.categories.map(({ category, count }) => [category, count]));
  const shown = eventCategories.filter(
    (category) => counts.has(category) || filters.category === category,
  );
  if (shown.length === 0) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label="Categorias"
      className="-mx-4 scroll-row gap-1 px-4 py-1 md:mx-0 md:gap-3 md:px-0"
    >
      {shown.map((category) => {
        const Icon = categoryIcons[category];
        const selected = filters.category === category;
        const count = counts.get(category) ?? 0;
        return (
          <Category key={category} asChild selected={selected}>
            <button
              type="button"
              aria-pressed={selected}
              aria-label={`${categoryLabels[category]}, ${eventCount(count)}`}
              onClick={() => onChange({ ...filters, category: selected ? null : category })}
              className="w-20 shrink-0 md:w-column-s"
            >
              <CategoryIcon>
                <Icon />
              </CategoryIcon>
              <CategoryLabel>{categoryLabels[category]}</CategoryLabel>
              <CategoryCount>{count}</CategoryCount>
            </button>
          </Category>
        );
      })}
    </div>
  );
}

function Dates({ facets, filters, onChange }: FilterRowProps) {
  const { when, from, to } = filters;
  return (
    <ChoiceRow
      aria-label="Data"
      className="shrink-0"
      value={when ?? "any"}
      onValueChange={(value) => {
        const preset = whenPresets.find((option) => option === value) ?? null;
        onChange(withWhen(filters, preset));
      }}
    >
      <ChoiceRowItem value="any">Qualquer data</ChoiceRowItem>
      {whenPresets.map((preset) => (
        <ChoiceRowItem
          key={preset}
          value={preset}
          disabled={facets?.when[preset] === 0 && when !== preset}
        >
          {whenLabels[preset]}
        </ChoiceRowItem>
      ))}
      {/* The days chosen in the Filtros, while they apply. */}
      {when === "range" && from !== null && to !== null ? (
        <ChoiceRowItem value="range">{rangeLabel(from, to)}</ChoiceRowItem>
      ) : null}
    </ChoiceRow>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center gap-3 pt-2">{children}</div>;
}

function MoreLink({
  total,
  shown,
  filters,
}: {
  total: number;
  shown: number;
  filters: ListingFilters;
}) {
  return (
    <Footer>
      <Button variant="secondary" className="w-full md:w-fit" asChild>
        <Link href={exploreHref(filters)}>
          {total > shown ? `Ver os ${eventCount(total)}` : "Explorar eventos"}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </Footer>
  );
}

function LoadMore({ list, shown, total }: { list: EventList; shown: number; total: number }) {
  const { status, load } = list.more;
  return (
    <Footer>
      <p className="type-body-s text-text-tertiary">
        Mostrando {shown.toLocaleString("pt-BR")} de {eventCount(total)}
      </p>
      {status === "failed" ? (
        <p role="alert" className="type-body-s text-text-danger">
          Não conseguimos carregar mais. Tente de novo.
        </p>
      ) : null}
      {status === "none" ? null : (
        <Button variant="secondary" loading={status === "loading"} onClick={load}>
          Carregar mais eventos
        </Button>
      )}
    </Footer>
  );
}
