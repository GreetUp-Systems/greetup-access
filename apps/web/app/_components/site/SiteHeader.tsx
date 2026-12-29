"use client";

import { Button } from "@access/ui/components/button";
import { GlassLens } from "@access/ui/components/glass";
import { Logo } from "@access/ui/components/logo";
import { Skeleton } from "@access/ui/components/skeleton";
import { ChevronDown, LayoutGrid, Ticket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import type { City } from "../../_lib/api/producer";
import { type SiteAccount, siteLinks } from "../../_lib/site/account";
import { siteCityLabel } from "../../_lib/site/city";
import { chooseSiteCity, useSiteCity } from "../../_lib/site/city-store";
import { keepCity } from "../../_lib/site/list-memory";
import { exploreHref, type ListingFilters, noFilters } from "../../_lib/site/listing-filters";
import { useScrolled } from "../../_lib/use-scrolled";
import { CityLabel, CityPicker } from "./CityPicker";
import { SiteAccountMenu } from "./SiteAccountMenu";
import { SiteSearch } from "./SiteSearch";

interface SiteHeaderProps {
  account: SiteAccount;
  /** Opens the identification with origin "login"; the person stays on the page (S17). */
  onSignIn: () => void;
  onSignOut: () => void;
  /** The search and the city of the page; without them, they lead to the Explorar. */
  browse?: SiteBrowse;
}

/** What the header's search and city do on the page it is in. */
export interface SiteBrowse {
  city: City | null;
  query: string | null;
  filters: ListingFilters;
  onSearch: (text: string) => void;
  onCity: (city: City | null) => void;
  /** A city found by the search, which leaves the other filters. */
  onCitySearch: (city: City) => void;
  /** Whether a search opens another page, the Explorar. */
  leaves: boolean;
}

/** On the pages without a list, a search or a city opens the Explorar (SPEC-016 §6). */
export function useExploreBrowse(): SiteBrowse {
  const router = useRouter();
  const city = useSiteCity();
  return useMemo(() => {
    const goToCity = (next: City | null): void => {
      chooseSiteCity(next);
      keepCity(next);
      router.push(exploreHref({ ...noFilters, city: next?.code ?? null }));
    };
    return {
      city,
      query: null,
      filters: noFilters,
      onSearch: (q) => router.push(exploreHref({ ...noFilters, q })),
      onCity: goToCity,
      onCitySearch: goToCity,
      leaves: true,
    };
  }, [city, router]);
}

/**
 * Figma: Cabeçalho do site (316:171), on the desktop of the public pages: the logo to the Início,
 * the search and the city, and on the right "Entrar" for a visitor, "Meus ingressos" and the avatar
 * for a buyer, and also "Painel do produtor" for a producer (S2); who does not sell yet also has
 * "Para produtores" where it fits. Transparent at the top; once the page scrolls, a glass capsule
 * floats over it (Cabeçalho rolado, 635:7907). While the session or the producer is unknown, an
 * esqueleto holds the place of the right group's last button (231:5834): the group grows to the
 * left, so nothing moves.
 */
export function SiteHeader({ account, onSignIn, onSignOut, browse }: SiteHeaderProps) {
  const explore = useExploreBrowse();
  const { city, query, filters, onSearch, onCity, onCitySearch, leaves } = browse ?? explore;
  const scrolled = useScrolled(24);
  return (
    <header
      data-scrolled={scrolled || undefined}
      className="group/header room sticky top-0 z-30 hidden h-bar px-4 md:block"
    >
      <div className="relative isolate mx-auto flex h-full max-w-page-content items-center gap-4">
        <div
          aria-hidden
          className="glass absolute -inset-x-4 inset-y-1 -z-10 -translate-y-3 rounded-full opacity-0 transition duration-(--duration-entrada) ease-entrada group-data-scrolled/header:translate-y-0 group-data-scrolled/header:opacity-100 motion-reduce:transition-none"
        >
          <GlassLens />
        </div>
        <Link
          href="/"
          className="rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
        >
          <Logo />
        </Link>
        <SiteSearch
          query={query}
          onSearch={onSearch}
          onCity={onCitySearch}
          leaves={leaves}
          placeholder="Buscar evento, lugar ou cidade"
          className="ml-6 w-footer-brand border border-border-subtle bg-bg-surface"
        />
        <CityPicker city={city} filters={filters} onChoose={onCity}>
          <Button
            variant="ghost"
            className="min-w-0 shrink"
            aria-label={`Cidade: ${siteCityLabel(city)}`}
          >
            <CityLabel city={city} />
            <ChevronDown aria-hidden />
          </Button>
        </CityPicker>
        <span className="flex-1" />
        <Account account={account} onSignIn={onSignIn} onSignOut={onSignOut} />
      </div>
    </header>
  );
}

function ForProducers() {
  return (
    <Button variant="ghost" asChild className="hidden beside:inline-flex">
      <Link href={siteLinks.producers.href}>{siteLinks.producers.label}</Link>
    </Button>
  );
}

function AccountSkeleton() {
  return (
    <Skeleton className="flex h-control-md items-center rounded-full border border-transparent px-4 type-ui-button-m">
      <span className="invisible">Entrar</span>
    </Skeleton>
  );
}

function Account({
  account,
  onSignIn,
  onSignOut,
}: Pick<SiteHeaderProps, "account" | "onSignIn" | "onSignOut">) {
  if (account.kind === "loading") {
    return <AccountSkeleton />;
  }
  if (account.kind === "visitor") {
    return (
      <>
        <ForProducers />
        <Button variant="inverse" onClick={onSignIn}>
          Entrar
        </Button>
      </>
    );
  }
  const { email, profile } = account;
  if (profile === "loading") {
    return <AccountSkeleton />;
  }
  return (
    <>
      {profile === "buyer" ? <ForProducers /> : null}
      <Button variant="ghost" asChild>
        <Link href={siteLinks.tickets.href}>
          <Ticket aria-hidden />
          {siteLinks.tickets.label}
        </Link>
      </Button>
      {profile === "buyer" ? null : (
        <Button variant="secondary" asChild>
          <Link href={siteLinks.dashboard.href}>
            <LayoutGrid aria-hidden />
            {siteLinks.dashboard.label}
          </Link>
        </Button>
      )}
      <SiteAccountMenu email={email} profile={profile} onSignOut={onSignOut} />
    </>
  );
}
