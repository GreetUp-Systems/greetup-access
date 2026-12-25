import { motionAllowed } from "@access/ui/lib/motion";

// The poster that was touched in the list grows into the top of the event's page, and goes back to
// its place (SPEC-016 S30). The page of the event comes from the server in the middle of the way,
// so the flight is not of an element: it is of an event, and whoever draws the poster at that moment
// takes it from where it is.

// Tokens duration/cena and easing/entrada: the Web Animations API takes no CSS variables.
const flightMs = 760;
const easing = "cubic-bezier(0.16, 0.9, 0.24, 1)";

interface Flight {
  slug: string;
  from: { left: number; top: number; width: number };
  startedAt: number;
}

/** Where in the site an event was opened: the same one may be in more than one of them. */
export type PosterOrigin = "deck" | "list" | "recent" | "search";

let flight: Flight | null = null;
/** The last event opened from the site, whose page has the way back to it. */
let opened: { slug: string; origin: PosterOrigin; arrived: boolean } | null = null;
/** The person swiped back and the browser moved the page itself (Safari on an iPhone). */
let swiped = false;
let listening = false;

/** Takes off from where `poster` is on the screen now. */
export function launchPoster(slug: string, poster: Element): void {
  const { left, top, width } = poster.getBoundingClientRect();
  flight = width === 0 ? null : { slug, from: { left, top, width }, startedAt: performance.now() };
}

/** Whether the poster on its way back is of this event, and left from this place. */
export function posterExpected(slug: string, origin: PosterOrigin): boolean {
  return (
    opened?.slug === slug &&
    opened.origin === origin &&
    flight?.slug === slug &&
    performance.now() - flight.startedAt < flightMs
  );
}

/** Flies `poster` from the launch to where it is, from the point the flight is at by now. */
export function landPoster(slug: string, poster: HTMLElement): void {
  if (flight === null || flight.slug !== slug || swiped || !motionAllowed()) {
    return;
  }
  const elapsed = performance.now() - flight.startedAt;
  const { left, top, width } = poster.getBoundingClientRect();
  if (elapsed >= flightMs || width === 0) {
    return;
  }
  const { from } = flight;
  const move = `translate(${from.left - left}px, ${from.top - top}px) scale(${from.width / width})`;
  const animation = poster.animate(
    [
      { transform: move, transformOrigin: "0 0", zIndex: 1 },
      { transform: "none", transformOrigin: "0 0", zIndex: 1 },
    ],
    { duration: flightMs, easing },
  );
  animation.currentTime = elapsed;
}

export function rememberOpened(slug: string, origin: PosterOrigin): void {
  opened = { slug, origin, arrived: false };
  swiped = false;
  if (!listening) {
    listening = true;
    // Heard before the list receives the poster, which waits for the next frame.
    window.addEventListener("popstate", (event) => {
      swiped = event.hasUAVisualTransition;
    });
  }
}

/** Whether this is the event's page arriving from the site: true once for each opening. */
export function takeArrival(slug: string): boolean {
  if (opened === null || opened.slug !== slug || opened.arrived) {
    return false;
  }
  opened.arrived = true;
  return true;
}

/** Whether the event's page was opened from the site, and not from a link. */
export function openedFromSite(slug: string): boolean {
  return opened?.slug === slug;
}

/** The event of the deck that was opened last, for the deck to come back with it in front. */
export function openedFromDeck(): string | null {
  return opened?.origin === "deck" ? opened.slug : null;
}
