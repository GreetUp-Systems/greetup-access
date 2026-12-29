"use client";

import { Button } from "@access/ui/components/button";
import { GlassLens } from "@access/ui/components/glass";
import { Logo } from "@access/ui/components/logo";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import { User } from "lucide-react";
import Link from "next/link";

import { type SiteAccount, siteLinks } from "../../../_lib/site/account";
import { sections } from "../../../_lib/site/producers-page";
import { useScrolled } from "../../../_lib/use-scrolled";
import { SiteAccountMenu } from "../SiteAccountMenu";

/**
 * Figma: Cabeçalho of Para produtores (743:6889, 743:7229; SPEC-016 S39): the page's own sections in the place
 * of the search, and the way in, which comes once the one of the opening has gone by.
 */
export function ProducersHeader({
  account,
  action,
  showsAction,
  onSignIn,
  onSignOut,
}: {
  account: SiteAccount;
  action: { href: string; label: string };
  showsAction: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}) {
  const scrolled = useScrolled(24);
  return (
    <header
      data-scrolled={scrolled || undefined}
      className="group/header room sticky top-0 z-30 h-top-bar px-4 md:h-bar"
    >
      <div className="relative isolate mx-auto flex h-full max-w-page-content items-center gap-2 md:gap-4">
        <div
          aria-hidden
          className="glass absolute -inset-x-2 inset-y-1 -z-10 -translate-y-3 rounded-full opacity-0 transition duration-(--duration-entrada) ease-entrada group-data-scrolled/header:translate-y-0 group-data-scrolled/header:opacity-100 motion-reduce:transition-none md:-inset-x-4"
        >
          <GlassLens />
        </div>
        <Link
          href="/"
          className="mr-auto rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent beside:mr-4"
        >
          <Logo height={24} className="md:hidden" />
          <Logo className="hidden md:block" />
        </Link>
        <nav aria-label="Nesta página" className="mr-auto hidden beside:flex">
          {Object.values(sections).map(({ id, label }) => (
            <Button key={id} variant="ghost" asChild>
              <a href={`#${id}`}>{label}</a>
            </Button>
          ))}
        </nav>
        <Button
          variant="inverse"
          asChild
          className={cn(
            "hidden transition duration-(--duration-entrada) motion-reduce:transition-none md:inline-flex",
            showsAction ? "opacity-100" : "invisible opacity-0",
          )}
        >
          <Link href={action.href}>{action.label}</Link>
        </Button>
        <Entry account={account} onSignIn={onSignIn} onSignOut={onSignOut} />
      </div>
    </header>
  );
}

function Entry({
  account,
  onSignIn,
  onSignOut,
}: {
  account: SiteAccount;
  onSignIn: () => void;
  onSignOut: () => void;
}) {
  if (account.kind === "visitor") {
    return (
      <Button variant="ghost" onClick={onSignIn}>
        Entrar
      </Button>
    );
  }
  if (account.kind === "loading" || account.profile === "loading") {
    return <Skeleton className="size-control-md rounded-full" />;
  }
  return (
    <>
      <span className="hidden md:block">
        <SiteAccountMenu email={account.email} profile={account.profile} onSignOut={onSignOut} />
      </span>
      <Button variant="ghost" size="icon-m" asChild className="md:hidden">
        <Link href={siteLinks.account.href} aria-label={siteLinks.account.label}>
          <User aria-hidden />
        </Link>
      </Button>
    </>
  );
}
