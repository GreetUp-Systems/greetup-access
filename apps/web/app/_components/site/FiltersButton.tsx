"use client";

import { ActionBar } from "@access/ui/components/action-bar";
import { Button } from "@access/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogGlassWindow,
  DialogTitle,
  DialogTrigger,
} from "@access/ui/components/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@access/ui/components/drawer";
import { Field, FieldError, FieldLabel } from "@access/ui/components/field";
import { FilterChip } from "@access/ui/components/filter-chip";
import { Input } from "@access/ui/components/input";
import { DESKTOP_QUERY, useMediaQuery } from "@access/ui/hooks/use-media-query";
import { Calendar, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import type { ListingFacets } from "../../_lib/api/listing";
import { eventCategories } from "../../_lib/api/producer";
import { categoryIcons, categoryLabels } from "../../_lib/event-categories";
import {
  clearedFilters,
  eventCount,
  filterCount,
  type ListingFilters,
  priceBands,
  priceLabels,
  whenLabels,
  whenPresets,
  withRange,
  withWhen,
} from "../../_lib/site/listing-filters";

interface FiltersProps {
  filters: ListingFilters;
  /** The counts of each option, of the filters applied. */
  facets: ListingFacets | null;
  onChange: (filters: ListingFilters) => void;
}

/**
 * Figma: Explorar · Filtros (360:2515 on the phone, a glass sheet; 635:6543 on the desktop, a glass
 * window). Quando, Categoria and Preço, each option with how many events it brings; every touch
 * already applies, and "Mostrar N eventos" goes back to the list (SPEC-016 S28).
 */
export function FiltersButton({ className, ...props }: FiltersProps & { className?: string }) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  // The two days being chosen, before they are a filter.
  const [picking, setPicking] = useState(props.filters.when === "range");
  const count = filterCount(props.filters);
  const options = <FilterOptions {...props} picking={picking} onPicking={setPicking} />;
  const clear = (): void => {
    setPicking(false);
    props.onChange(clearedFilters(props.filters));
  };
  const trigger = (
    <Button variant="secondary" className={className} iconLeft={<SlidersHorizontal aria-hidden />}>
      {count === 0 ? "Filtros" : `Filtros · ${count}`}
    </Button>
  );

  if (desktop) {
    return (
      <Dialog>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogGlassWindow aria-describedby={undefined}>
          <div className="flex h-16 shrink-0 items-center justify-between pr-2-5 pl-5">
            <DialogTitle className="type-heading-h4">Filtros</DialogTitle>
            <DialogClose asChild>
              <Button variant="glass-bare" size="icon-m" aria-label="Fechar">
                <X />
              </Button>
            </DialogClose>
          </div>
          {options}
          <Actions
            facets={props.facets}
            onClear={clear}
            close={(button) => <DialogClose asChild>{button}</DialogClose>}
          />
        </DialogGlassWindow>
      </Dialog>
    );
  }
  return (
    <Drawer>
      <DrawerTrigger asChild>{trigger}</DrawerTrigger>
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader className="h-12">
          <DrawerTitle className="type-heading-h4">Filtros</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="glass-bare" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        {options}
        <Actions
          facets={props.facets}
          onClear={clear}
          close={(button) => <DrawerClose asChild>{button}</DrawerClose>}
        />
      </DrawerContent>
    </Drawer>
  );
}

function Actions({
  facets,
  onClear,
  close,
}: {
  facets: ListingFacets | null;
  onClear: () => void;
  close: (button: ReactNode) => ReactNode;
}) {
  const total = facets?.total ?? 0;
  return (
    <ActionBar className="m-3 shrink-0">
      <Button variant="secondary" onClick={onClear}>
        Limpar
      </Button>
      {close(
        <Button variant="inverse">
          {total === 0 ? "Nenhum evento" : `Mostrar ${eventCount(total)}`}
        </Button>,
      )}
    </ActionBar>
  );
}

function FilterOptions({
  filters,
  facets,
  onChange,
  picking,
  onPicking,
}: FiltersProps & { picking: boolean; onPicking: (picking: boolean) => void }) {
  const byCategory = new Map(facets?.categories.map(({ category, count }) => [category, count]));
  const byPrice = new Map(facets?.prices.map(({ band, count }) => [band, count]));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-2 pb-4 md:px-5">
      <Options title="Quando">
        <FilterChip
          selected={filters.when === null && !picking}
          onClick={() => {
            onPicking(false);
            onChange(withWhen(filters, null));
          }}
        >
          Qualquer data
        </FilterChip>
        {whenPresets.map((when) => {
          const count = facets?.when[when];
          const selected = filters.when === when && !picking;
          return (
            <FilterChip
              key={when}
              selected={selected}
              count={count}
              disabled={count === 0 && !selected}
              onClick={() => {
                onPicking(false);
                onChange(withWhen(filters, when));
              }}
            >
              {whenLabels[when]}
            </FilterChip>
          );
        })}
        <FilterChip
          selected={picking}
          icon={<Calendar aria-hidden />}
          aria-expanded={picking}
          onClick={() => onPicking(true)}
        >
          Escolher datas
        </FilterChip>
        {picking ? <DateRange filters={filters} onChange={onChange} /> : null}
      </Options>
      <Options title="Categoria">
        {eventCategories.map((category) => {
          const count = byCategory.get(category) ?? 0;
          const selected = filters.category === category;
          const Icon = categoryIcons[category];
          return count === 0 && !selected ? null : (
            <FilterChip
              key={category}
              selected={selected}
              count={count}
              icon={<Icon aria-hidden />}
              onClick={() => onChange({ ...filters, category: selected ? null : category })}
            >
              {categoryLabels[category]}
            </FilterChip>
          );
        })}
      </Options>
      <Options title="Preço">
        <FilterChip
          selected={filters.price === null}
          onClick={() => onChange({ ...filters, price: null })}
        >
          Qualquer preço
        </FilterChip>
        {priceBands.map((price) => {
          const count = byPrice.get(price) ?? 0;
          const selected = filters.price === price;
          return (
            <FilterChip
              key={price}
              selected={selected}
              count={count}
              disabled={count === 0 && !selected}
              onClick={() => onChange({ ...filters, price: selected ? null : price })}
            >
              {priceLabels[price]}
            </FilterChip>
          );
        })}
      </Options>
    </div>
  );
}

function Options({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="type-body-l-strong text-text-primary">
        {title}
      </h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** "Escolher datas": the browser's own calendar, a day each. It applies once both make sense. */
function DateRange({ filters, onChange }: Pick<FiltersProps, "filters" | "onChange">) {
  const id = useId();
  const [from, setFrom] = useState(filters.from ?? "");
  const [to, setTo] = useState(filters.to ?? "");
  const inverted = from !== "" && to !== "" && from > to;

  const pick = (nextFrom: string, nextTo: string): void => {
    setFrom(nextFrom);
    setTo(nextTo);
    if (nextFrom !== "" && nextTo !== "" && nextFrom <= nextTo) {
      onChange(withRange(filters, nextFrom, nextTo));
    }
  };

  return (
    <div className="grid w-full grid-cols-2 gap-3 pt-1">
      <Field>
        <FieldLabel htmlFor={`${id}-from`}>De</FieldLabel>
        <Input
          id={`${id}-from`}
          type="date"
          value={from}
          onChange={(event) => pick(event.target.value, to)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-to`}>Até</FieldLabel>
        <Input
          id={`${id}-to`}
          type="date"
          min={from === "" ? undefined : from}
          value={to}
          aria-invalid={inverted || undefined}
          aria-describedby={inverted ? `${id}-error` : undefined}
          onChange={(event) => pick(from, event.target.value)}
        />
      </Field>
      {inverted ? (
        <FieldError id={`${id}-error`} className="col-span-2">
          A última data vem depois da primeira.
        </FieldError>
      ) : null}
    </div>
  );
}
