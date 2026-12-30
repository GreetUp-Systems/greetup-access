/** The places of the producer system's navigation (SPEC-015 N2, SPEC-009 C9). */
export type ProducerSection = "dashboard" | "events" | "entry" | "receiving";

export interface ProducerNavItem {
  section: ProducerSection;
  href: string;
  label: string;
}

export const producerNav: readonly ProducerNavItem[] = [
  { section: "dashboard", href: "/producer", label: "Painel" },
  { section: "events", href: "/producer/events", label: "Eventos" },
  { section: "entry", href: "/producer/entry", label: "Entrada" },
  { section: "receiving", href: "/producer/receiving", label: "Recebimento" },
];

/** The item the path belongs to; the profile and the focused entry belong to none. */
export function activeSection(pathname: string): ProducerSection | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/producer") {
    return "dashboard";
  }
  if (path === "/producer/events" || path.startsWith("/producer/events/")) {
    return "events";
  }
  if (path === "/producer/entry" || path.startsWith("/producer/entry/")) {
    return "entry";
  }
  if (path === "/producer/receiving" || path.startsWith("/producer/receiving/")) {
    return "receiving";
  }
  return null;
}

const innerPagesWithTabs = /^\/producer\/(entry\/[^/]+|events\/[^/]+\/participants)$/;

/**
 * The phone's Barra de abas only on the root of each section; inner pages (the profile, an event)
 * have a back button instead (Mobile · Perfil do produtor, 300:4356; SPEC-015 N7). The door of an
 * event is the root of Entrada, with one event chosen; its reader takes the whole screen. The list of
 * participants, where a producer goes back and forth to Entrada, has it too (SPEC-012 §6).
 */
export function showsTabBar(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  return producerNav.some((item) => item.href === path) || innerPagesWithTabs.test(path);
}

/** Two letters for the avatar: the first letters of the first and the last word. */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((word) => word.length > 0);
  if (words.length === 0) {
    return "";
  }
  const first = words[0]!.charAt(0);
  const last = words.length > 1 ? words[words.length - 1]!.charAt(0) : "";
  return `${first}${last}`.toLocaleUpperCase("pt-BR");
}
