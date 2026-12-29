import { type SiteLink, siteLinks } from "./account";

/** The tabs of the public site on the phone (SPEC-016 S4). */
export type SiteTab = "home" | "tickets" | "account";

export const siteTabs: ReadonlyArray<SiteLink & { tab: SiteTab }> = [
  { tab: "home", href: "/", label: "Início" },
  { tab: "tickets", href: siteLinks.tickets.href, label: "Ingressos" },
  { tab: "account", href: siteLinks.account.href, label: "Conta" },
];

function clean(pathname: string): string {
  const path = pathname.replace(/\/+$/, "");
  return path === "" ? "/" : path;
}

/** The tab a path belongs to; pages outside the three sections belong to none. The Explorar is of the Início. */
export function activeTab(pathname: string): SiteTab | null {
  const path = clean(pathname);
  if (path === "/" || path === siteLinks.explore.href) {
    return "home";
  }
  if (path === "/me/tickets" || path.startsWith("/me/tickets/")) {
    return "tickets";
  }
  if (path === "/me") {
    return "account";
  }
  return null;
}

/**
 * The Barra de abas on the root of each tab and on the Explorar: the opened ticket
 * (/me/tickets/[id]) has its own back button instead (S4).
 */
export function showsSiteTabBar(pathname: string): boolean {
  const path = clean(pathname);
  return path === siteLinks.explore.href || siteTabs.some((tab) => tab.href === path);
}

/**
 * Rodapé do site (316:234): only the places that exist (S16). The Access column comes with the
 * terms.
 */
export const footerColumns: ReadonlyArray<{ title: string; links: readonly SiteLink[] }> = [
  { title: "Para você", links: [siteLinks.explore, siteLinks.tickets] },
  {
    title: "Para produtores",
    links: [siteLinks.sell, siteLinks.dashboard],
  },
];
