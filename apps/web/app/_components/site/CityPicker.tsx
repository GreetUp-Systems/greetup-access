"use client";

import { Button } from "@access/ui/components/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@access/ui/components/drawer";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@access/ui/components/input-group";
import { Option } from "@access/ui/components/option";
import { Popover, PopoverContent, PopoverTrigger } from "@access/ui/components/popover";
import { Skeleton } from "@access/ui/components/skeleton";
import { WaitingIcon } from "@access/ui/components/waiting-icon";
import { DESKTOP_QUERY, useMediaQuery } from "@access/ui/hooks/use-media-query";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

import { type CityWithEvents, getCities, getFacets, getNearestCity } from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { siteCityLabel } from "../../_lib/site/city";
import { type ListingFilters, noFilters } from "../../_lib/site/listing-filters";

interface CityPickerProps {
  city: City | null;
  /** The other filters of the page: each city counts the events under them. */
  filters?: ListingFilters;
  /** Null is the whole country. */
  onChoose: (city: City | null) => void;
  /** The button that opens it. */
  children: ReactNode;
}

/**
 * Figma: Filtro de cidade (354:84), a glass window under its button on the desktop, and Explorar ·
 * Cidade (360:16030), a glass sheet on the phone. The cities with events, with how many each has
 * under the page's filters; "Usar minha localização" finds the nearest one (SPEC-016 S6, S24).
 */
export function CityPicker({ city, filters = noFilters, onChoose, children }: CityPickerProps) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [open, setOpen] = useState(false);
  const options = (
    <CityOptions
      city={city}
      filters={filters}
      onChoose={(next) => {
        setOpen(false);
        onChoose(next);
      }}
    />
  );

  if (desktop) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{children}</PopoverTrigger>
        <PopoverContent aria-label="Escolher cidade" className="w-city-panel p-3">
          {options}
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>{children}</DrawerTrigger>
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader className="h-12">
          <DrawerTitle className="type-heading-h4">Cidade</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="glass-bare" size="icon-m" aria-label="Fechar">
              <X />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <div className="flex min-h-0 flex-col px-4 pt-2 pb-6">{options}</div>
      </DrawerContent>
    </Drawer>
  );
}

const searchDelayMs = 200;

type Located = "idle" | "finding" | "failed" | "none";
const locationNotes: Partial<Record<Located, string>> = {
  failed: "Não deu para usar sua localização. Escolha a cidade na lista.",
  none: "Nenhuma cidade com eventos por enquanto.",
};

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("This browser has no location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      // The nearest city needs no more than the network knows.
      enableHighAccuracy: false,
      maximumAge: 10 * 60_000,
      timeout: 10_000,
    });
  });
}

function CityOptions({
  city,
  filters,
  onChoose,
}: {
  city: City | null;
  filters: ListingFilters;
  onChoose: (city: City | null) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [cities, setCities] = useState<CityWithEvents[] | "loading" | "failed">("loading");
  const [total, setTotal] = useState<number | undefined>();
  const [located, setLocated] = useState<Located>("idle");
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLUListElement>(null);
  const name = text.trim();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(
      () => {
        getCities(filters, { name, signal }).then(
          (found) => {
            setCities(found);
            setActive(name === "" ? -1 : 0);
          },
          () => {
            if (!signal.aborted) {
              setCities("failed");
            }
          },
        );
      },
      name === "" ? 0 : searchDelayMs,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, name]);

  useEffect(() => {
    const controller = new AbortController();
    getFacets({ ...filters, city: null }, { signal: controller.signal }).then(
      (facets) => setTotal(facets.total),
      // Without the number, the option still works.
      () => undefined,
    );
    return () => controller.abort();
  }, [filters]);

  const locate = async (): Promise<void> => {
    setLocated("finding");
    try {
      const { coords } = await currentPosition();
      const nearest = await getNearestCity(coords);
      if (nearest === null) {
        setLocated("none");
        return;
      }
      onChoose(nearest);
    } catch {
      setLocated("failed");
    }
  };

  const found = typeof cities === "string" ? [] : cities;
  // Before the cities, and only while nothing is typed.
  const fixed = name === "" ? 2 : 0;
  const choose = (index: number): void => {
    if (fixed > 0 && index === 0) {
      void locate();
    } else if (fixed > 0 && index === 1) {
      onChoose(null);
    } else {
      const chosen = found[index - fixed];
      if (chosen !== undefined) {
        onChoose({ code: chosen.code, name: chosen.name, uf: chosen.uf });
      }
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const count = fixed + found.length;
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && count > 0) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = active === -1 && step === -1 ? count - 1 : (active + step + count) % count;
      setActive(next);
      list.current?.querySelector(`[id="${id}-${next}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      choose(active);
    }
  };

  const option = (index: number) => ({
    id: `${id}-${index}`,
    size: "l" as const,
    active: index === active,
    onMouseEnter: () => setActive(index),
    onClick: () => choose(index),
  });

  return (
    <>
      <InputGroup size="l" className="shrink-0">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          role="combobox"
          aria-label="Buscar cidade"
          placeholder="Buscar cidade"
          autoComplete="off"
          enterKeyHint="search"
          aria-expanded
          aria-autocomplete="list"
          aria-controls={`${id}-list`}
          aria-activedescendant={active < 0 ? undefined : `${id}-${active}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </InputGroup>
      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-label="Cidades"
        className="mt-2 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
      >
        {fixed > 0 ? (
          <>
            <Option
              {...option(0)}
              icon={
                <WaitingIcon waiting={located === "finding"}>
                  <LocateFixed aria-hidden />
                </WaitingIcon>
              }
            >
              {located === "finding" ? "Procurando a cidade mais perto…" : "Usar minha localização"}
            </Option>
            <Option {...option(1)} count={total} chosen={city === null}>
              {siteCityLabel(null)}
            </Option>
            <li role="presentation" className="px-2 pt-3 pb-1 type-body-s text-text-tertiary">
              Cidades com eventos
            </li>
          </>
        ) : null}
        {cities === "loading"
          ? [0, 1, 2].map((row) => (
              <li key={row} role="presentation" className="flex h-control-md items-center px-2">
                <Skeleton className="h-4 w-column-m rounded-sm" />
              </li>
            ))
          : found.map((item, at) => (
              <Option
                key={item.code}
                {...option(fixed + at)}
                count={item.count}
                chosen={city?.code === item.code}
              >
                {siteCityLabel(item)}
              </Option>
            ))}
      </ul>
      <p role="status" className="px-2 type-body-s text-text-secondary empty:hidden">
        {cities === "failed"
          ? "Não conseguimos carregar as cidades. Tente de novo."
          : cities !== "loading" && found.length === 0
            ? name === ""
              ? "Nenhuma cidade com eventos nesses filtros."
              : "Nenhuma cidade com esse nome tem evento agora."
            : locationNotes[located]}
      </p>
    </>
  );
}

/** The city on a button: the pin, the name and the arrow. */
export function CityLabel({ city }: { city: City | null }) {
  return (
    <>
      <MapPin aria-hidden className="text-icon-accent" />
      <span className="truncate">{siteCityLabel(city)}</span>
    </>
  );
}
