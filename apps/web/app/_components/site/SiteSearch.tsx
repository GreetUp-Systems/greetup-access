"use client";

import { EventThumbnail } from "@access/ui/components/event-cover";
import {
  SearchPanel,
  SearchPanelContent,
  SearchPanelIcon,
  searchPanelInput,
  SearchPanelItem,
} from "@access/ui/components/search-panel";
import { WaitingIcon } from "@access/ui/components/waiting-icon";
import { cn } from "@access/ui/lib/utils";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";

import {
  type CityWithEvents,
  type EventListing,
  getCities,
  getListing,
} from "../../_lib/api/listing";
import type { City } from "../../_lib/api/producer";
import { changeScreen } from "../../_lib/change-screen";
import { formatEventDay } from "../../_lib/format";
import { siteCityLabel } from "../../_lib/site/city";
import { eventCount, noFilters, searchMaxLength } from "../../_lib/site/listing-filters";
import { rememberOpened } from "../../_lib/site/poster-flight";
import { foldText, highlight } from "../../_lib/site/search-text";

const typingMs = 150;

interface Results {
  /** What they answer to; "" are the suggestions of an empty search. */
  text: string;
  listing: EventListing;
  cities: CityWithEvents[];
}

interface SiteSearchProps {
  /** The search applied on the page. */
  query: string | null;
  onSearch: (text: string) => void;
  onCity: (city: City) => void;
  /** Off on the Explorar: elsewhere a search opens it, and the window waits for that page. */
  leaves: boolean;
  className?: string;
  /** After the pill's text, inside it: the city, on the phone. */
  children?: ReactNode;
  placeholder: string;
}

/**
 * Figma: Busca do site (324:195), the pill, and Busca aberta (635:7103, 635:7558), the panel it
 * grows into (SPEC-016 S33): events and cities as the person types, from the whole country. Setas
 * and Enter choose a line; Enter without one opens the Explorar.
 */
export function SiteSearch({
  query,
  onSearch,
  onCity,
  leaves,
  className,
  children,
  placeholder,
}: SiteSearchProps) {
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLButtonElement>(null);
  const show = (next: boolean): void => {
    if (next !== open) {
      changeScreen(() => setOpen(next));
    }
  };

  return (
    <div
      data-morph={open ? undefined : "search"}
      className={cn(
        "relative flex h-control-md min-w-0 items-center rounded-full",
        open && "invisible",
        className,
      )}
    >
      <button
        ref={pill}
        type="button"
        aria-haspopup="dialog"
        aria-label={query === null ? "Buscar evento, lugar ou cidade" : `Buscar: ${query}`}
        onClick={() => show(true)}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-full px-4 type-body-m text-text-secondary outline-none hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
      >
        <Search aria-hidden className="size-icon-md shrink-0" />
        <span className={cn("truncate", query !== null && "text-text-primary")}>
          {query ?? placeholder}
        </span>
      </button>
      {children}
      <SearchPanel open={open} onOpenChange={show}>
        {open ? (
          <SearchWindow
            query={query}
            onSearch={onSearch}
            onCity={onCity}
            onDone={leaves ? null : () => setOpen(false)}
            onClosed={() => pill.current?.focus({ preventScroll: true })}
          />
        ) : null}
      </SearchPanel>
    </div>
  );
}

function SearchWindow({
  query,
  onSearch,
  onCity,
  onDone,
  onClosed,
}: Pick<SiteSearchProps, "query" | "onSearch" | "onCity"> & {
  /** Closes it after a choice, on the page that answers itself; null when another page comes. */
  onDone: (() => void) | null;
  onClosed: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const [text, setText] = useState(query ?? "");
  const [results, setResults] = useState<Results | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(-1);
  const [opening, startOpening] = useTransition();
  /** The line whose page is on its way. */
  const [chosen, setChosen] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const term = text.trim();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(
      () => {
        const events =
          term === ""
            ? getListing({ ...noFilters, sort: "popular" }, { limit: 4, signal })
            : getListing({ ...noFilters, q: term }, { limit: 5, signal });
        Promise.all([events, getCities(noFilters, { name: term, signal })]).then(
          ([listing, cities]) => {
            setResults({ text: term, listing, cities: cities.slice(0, term === "" ? 4 : 3) });
            setFailed(false);
            setActive(-1);
          },
          () => setFailed(!signal.aborted),
        );
      },
      term === "" ? 0 : typingMs,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const events = results?.listing.items ?? [];
  const cities = results?.cities ?? [];
  const everything = term !== "" && events.length > 0;
  const count = events.length + cities.length + Number(everything);

  const go = (index: number, act: () => void): void => {
    setChosen(index);
    // The window stays, with the line waiting, until the other page is here.
    startOpening(act);
  };
  const search = (): void => {
    if (term === "") {
      return;
    }
    if (onDone !== null) {
      onDone();
      onSearch(term);
      return;
    }
    go(count - 1, () => onSearch(term));
  };
  const choose = (index: number): void => {
    const event = events[index];
    const city = cities[index - events.length];
    if (event !== undefined) {
      rememberOpened(event.slug, "search");
      go(index, () => router.push(`/e/${event.slug}`));
    } else if (city !== undefined) {
      const { code, name, uf } = city;
      if (onDone !== null) {
        onDone();
        onCity({ code, name, uf });
        return;
      }
      go(index, () => onCity({ code, name, uf }));
    } else {
      search();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && count > 0) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = active === -1 && step === -1 ? count - 1 : (active + step + count) % count;
      setActive(next);
      list.current?.querySelector(`[id="${id}-${next}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (active >= 0) {
        choose(active);
      } else {
        search();
      }
    }
  };

  const line = (index: number) => ({
    id: `${id}-${index}`,
    active: index === active,
    onMouseEnter: () => setActive(index),
    onClick: () => choose(index),
  });
  const waiting = (index: number, otherwise?: ReactNode): ReactNode => (
    <WaitingIcon waiting={opening && chosen === index}>{otherwise}</WaitingIcon>
  );
  const marked = (value: string): ReactNode =>
    highlight(value, foldText(results?.text ?? "")).map((part, at) =>
      part.found ? (
        <span key={at} className="text-text-accent">
          {part.text}
        </span>
      ) : (
        part.text
      ),
    );

  return (
    <SearchPanelContent
      title="Buscar"
      data-morph="search"
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        onClosed();
      }}
      field={
        <input
          type="search"
          role="combobox"
          aria-label="Buscar evento, lugar ou cidade"
          placeholder="Evento, lugar ou cidade"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={searchMaxLength}
          aria-expanded={count > 0}
          aria-autocomplete="list"
          aria-controls={`${id}-results`}
          aria-activedescendant={active < 0 ? undefined : `${id}-${active}`}
          className={cn(searchPanelInput, "[&::-webkit-search-cancel-button]:hidden")}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
        />
      }
    >
      <div ref={list} id={`${id}-results`} role="listbox" aria-label="Resultados">
        {events.length > 0 ? (
          <Group title={results?.text === "" ? "Em alta agora" : "Eventos"}>
            {events.map((event, index) => {
              const { weekday, day, month } = formatEventDay(event.startsAt);
              const city = event.city === null ? null : siteCityLabel(event.city);
              return (
                <SearchPanelItem
                  key={event.slug}
                  {...line(index)}
                  media={
                    <EventThumbnail
                      src={event.coverUrl}
                      className="aspect-video h-avatar-m w-auto rounded-sm md:h-avatar-m md:w-auto"
                    />
                  }
                  title={marked(event.name)}
                  detail={
                    <>
                      {weekday}, {day} {month}
                      {[event.venueName, city].map((place) =>
                        place === null || place === "" ? null : (
                          <span key={place}> · {marked(place)}</span>
                        ),
                      )}
                    </>
                  }
                  aside={waiting(index)}
                />
              );
            })}
          </Group>
        ) : null}
        {cities.length > 0 ? (
          <Group title="Cidades">
            {cities.map((city, at) => (
              <SearchPanelItem
                key={city.code}
                {...line(events.length + at)}
                media={
                  <SearchPanelIcon>
                    <MapPin />
                  </SearchPanelIcon>
                }
                title={marked(siteCityLabel(city))}
                aside={waiting(events.length + at, eventCount(city.count))}
              />
            ))}
          </Group>
        ) : null}
        {everything && results !== null ? (
          <ul role="group" aria-label="Todos os resultados">
            <SearchPanelItem
              {...line(count - 1)}
              media={
                <SearchPanelIcon>
                  <Search />
                </SearchPanelIcon>
              }
              title={
                <>
                  {results.listing.total === 1
                    ? "Ver o resultado"
                    : `Ver os ${results.listing.total.toLocaleString("pt-BR")} resultados`}
                  <span className="hidden md:inline"> para “{results.text}”</span>
                </>
              }
              aside={waiting(count - 1, <ArrowRight aria-hidden />)}
            />
          </ul>
        ) : null}
      </div>
      <div role="status" className="px-5 empty:hidden">
        {failed ? (
          <p className="py-6 type-body-m text-text-secondary">
            Não conseguimos buscar agora. Confira a internet e tente de novo.
          </p>
        ) : results !== null && results.text !== "" && count === 0 ? (
          <div className="flex flex-col items-center gap-1 py-10 text-center">
            <p className="type-heading-h4 text-text-primary">Nada com “{results.text}”</p>
            <p className="type-body-m text-text-secondary">
              Confira a grafia ou busque pela cidade.
            </p>
          </div>
        ) : null}
      </div>
    </SearchPanelContent>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ul role="group" aria-label={title}>
      <li role="presentation" className="px-5 pt-4 pb-1 type-body-s text-text-tertiary">
        {title}
      </li>
      {children}
    </ul>
  );
}
