"use client";

import { Button } from "@access/ui/components/button";
import { Logo } from "@access/ui/components/logo";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import { ChevronLeft, MapPin, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";

import { type SiteAccount, siteLinks } from "../../_lib/site/account";
import { siteCityLabel } from "../../_lib/site/city";
import { useScrolled } from "../../_lib/use-scrolled";
import { Identification } from "../identification/Identification";
import { CityPicker } from "./CityPicker";
import { SiteFooter } from "./SiteFooter";
import { type SiteBrowse, SiteHeader } from "./SiteHeader";
import { SiteSearch } from "./SiteSearch";
import { SiteTabBar } from "./SiteTabBar";
import { useSiteAccount } from "./useSiteAccount";

/**
 * The frame of the open pages with a list, the Início and the Explorar (SPEC-016 16C): the Cabeçalho
 * do site on the desktop; on the phone, the logo and the account over the search pill, which stays
 * when the page scrolls; the footer and the Barra de abas.
 */
export function SiteFrame({
  browse,
  back = false,
  over = null,
  children,
}: {
  browse: SiteBrowse;
  /** On the phone, the way back to the Início in the place of the logo (Explorar, 358:2380). */
  back?: boolean;
  /** Over the page: the event being opened. */
  over?: ReactNode;
  children: ReactNode;
}) {
  const { account, signOut } = useSiteAccount();
  const pathname = usePathname();
  const [signingIn, setSigningIn] = useState(false);

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-bg-canvas">
      <SiteHeader
        account={account}
        onSignIn={() => setSigningIn(true)}
        onSignOut={signOut}
        browse={browse}
      />
      {back ? null : <PhoneTop account={account} onSignIn={() => setSigningIn(true)} />}
      <PhoneSearch browse={browse} back={back} />
      <main className="flex-1">{children}</main>
      <SiteFooter phone />
      <SiteTabBar pathname={pathname} />
      {over}
      {signingIn ? (
        <Identification
          origin="login"
          onClose={() => setSigningIn(false)}
          onDone={() => setSigningIn(false)}
        />
      ) : null}
    </div>
  );
}

/** Figma: Topo of the Início on the phone (327:600). It leaves with the scroll. */
function PhoneTop({ account, onSignIn }: { account: SiteAccount; onSignIn: () => void }) {
  return (
    <header className="flex h-top-bar items-center justify-between px-4 md:hidden">
      <Link
        href="/"
        className="rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
      >
        <Logo height={24} />
      </Link>
      {account.kind === "loading" ? (
        <Skeleton className="flex h-control-sm items-center rounded-full px-3 type-ui-button-m">
          <span className="invisible">Entrar</span>
        </Skeleton>
      ) : account.kind === "visitor" ? (
        <Button variant="inverse" size="s" onClick={onSignIn}>
          Entrar
        </Button>
      ) : (
        <Button variant="ghost" size="icon-m" asChild>
          <Link href={siteLinks.account.href} aria-label={siteLinks.account.label}>
            <User aria-hidden />
          </Link>
        </Button>
      )}
    </header>
  );
}

/** Figma: Busca do site, Formato = Celular (324:182), with the city at its end. */
function PhoneSearch({ browse, back }: { browse: SiteBrowse; back: boolean }) {
  const { city, query, filters, onSearch, onCity, onCitySearch, leaves } = browse;
  const scrolled = useScrolled(back ? 8 : 56);
  return (
    <div className="sticky top-0 z-30 flex items-center gap-1 px-4 py-2 md:hidden">
      {back ? (
        <Button variant={scrolled ? "glass" : "ghost"} size="icon-m" className="-ml-2" asChild>
          <Link href="/" aria-label="Voltar ao início">
            <ChevronLeft aria-hidden />
          </Link>
        </Button>
      ) : null}
      <SiteSearch
        query={query}
        onSearch={onSearch}
        onCity={onCitySearch}
        leaves={leaves}
        placeholder="Evento, lugar ou cidade"
        className={cn("flex-1", scrolled ? "glass" : "border border-border-subtle bg-bg-surface")}
      >
        <span aria-hidden className="h-5 w-px shrink-0 bg-glass-rim" />
        <CityPicker city={city} filters={filters} onChoose={onCity}>
          <button
            type="button"
            aria-label={`Cidade: ${siteCityLabel(city)}`}
            className="flex h-full max-w-column-s shrink-0 cursor-pointer items-center gap-1-5 rounded-full pr-4 pl-3 type-body-m-strong text-text-primary outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
          >
            <MapPin aria-hidden className="size-icon-sm shrink-0 text-icon-accent" />
            <span className="truncate">{city?.name ?? "Brasil"}</span>
          </button>
        </CityPicker>
      </SiteSearch>
    </div>
  );
}
