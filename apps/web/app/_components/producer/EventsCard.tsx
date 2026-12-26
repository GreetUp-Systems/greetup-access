"use client";

import { Button } from "@access/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@access/ui/components/input-group";
import { SegmentedControl, SegmentedControlItem } from "@access/ui/components/segmented-control";
import { Tabs, TabsContent } from "@access/ui/components/tabs";
import { Calendar, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import type { ProducerEvent } from "../../_lib/api/producer";
import { eventsHref } from "../../_lib/producer/event-flow";
import { type EventTab, eventTabs, filterEvents, groupEvents } from "../../_lib/producer/events";
import { EmptyState } from "./EmptyState";
import { EventRows } from "./EventRows";

// Figma: Eventos · Aba vazia (432:3428, 432:3813), Busca sem resultado (432:3625) and the
// first event of the Painel (299:3865), whose text the empty À venda reuses.
const emptyTab: Record<EventTab, { title: string; description: string }> = {
  on_sale: {
    title: "Nenhum evento à venda",
    description: "Publique um rascunho para começar a vender.",
  },
  drafts: {
    title: "Nenhum rascunho",
    description: "O evento fica aqui enquanto você prepara, até publicar.",
  },
  ended: {
    title: "Nenhum evento encerrado",
    description: "Os eventos aparecem aqui depois que acontecem.",
  },
};

/** Figma: Botão/Inverso "Criar evento": S on the phone; M on the desktop or where `size` says. */
export function CreateEventButton({ size }: { size: "s" | "m" }) {
  return (
    <Button
      asChild
      variant="inverse"
      size={size}
      className={size === "s" ? "md:h-control-md md:px-4" : undefined}
    >
      <Link href="/producer/events/new">
        <Plus aria-hidden />
        Criar evento
      </Link>
    </Button>
  );
}

/** `?aba=` of Eventos; À venda has none. */
const tabParams: Record<EventTab, string | null> = {
  on_sale: null,
  drafts: "rascunhos",
  ended: "encerrados",
};

/**
 * Figma: Eventos (307:2983, 307:3341): À venda, Rascunhos and Encerrados, with the search by name on the
 * desktop (SPEC-015 §6). The tab is in the address, where "Terminar depois" leaves the producer.
 */
export function EventsCard({ events }: { events: readonly ProducerEvent[] }) {
  const aba = useSearchParams().get("aba");
  const tab = eventTabs.find(({ tab: option }) => tabParams[option] === aba)?.tab ?? "on_sale";
  const [query, setQuery] = useState("");
  const groups = useMemo(() => groupEvents(events, new Date()), [events]);

  const choose = (value: string): void => {
    const param = tabParams[value as EventTab];
    window.history.replaceState(
      null,
      "",
      param === null ? eventsHref : `${eventsHref}?aba=${param}`,
    );
  };

  return (
    <Tabs value={tab} onValueChange={choose} className="gap-5 md:gap-4">
      <div className="flex items-center justify-between gap-6">
        <SegmentedControl
          aria-label="Eventos"
          className="md:w-content-column md:max-w-filter-panel"
        >
          {eventTabs.map(({ tab: value, label }) => (
            <SegmentedControlItem key={value} value={value}>
              {label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <InputGroup size="m" className="hidden w-search-field md:flex">
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Buscar evento"
            aria-label="Buscar evento"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </InputGroup>
      </div>
      {eventTabs.map(({ tab: value, label }) => {
        const inTab = groups[value];
        // The phone has no search, so its query is always empty.
        const visible = filterEvents(inTab, query);
        return (
          <TabsContent key={value} value={value}>
            {inTab.length === 0 && value === "on_sale" && events.length === 0 ? (
              <EmptyState
                icon={<Calendar />}
                title="Crie seu primeiro evento"
                description="Data, local, tipos de ingresso e preço. Quando você publicar, as vendas aparecem aqui."
                action={<CreateEventButton size="m" />}
              />
            ) : inTab.length === 0 ? (
              <EmptyState icon={<Calendar />} {...emptyTab[value]} />
            ) : visible.length === 0 ? (
              <EmptyState
                icon={<Search />}
                title="Nenhum evento encontrado"
                description="Confira o nome ou busque de outro jeito."
              />
            ) : (
              <EventRows events={visible} label={label} />
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
