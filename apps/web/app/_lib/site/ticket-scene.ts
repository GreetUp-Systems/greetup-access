import { motionAllowed } from "@access/ui/lib/motion";

// Meus ingressos and the opened ticket are one area that reads the route (SPEC-014 9F): opening one
// changes the address in the browser's history, without asking the server, and the card that was
// touched grows into the ticket (M21) inside a view transition.

/** The screen has not come by then: it changes without the movement. */
const arrivalMs = 500;

let arrived: (() => void) | null = null;
/** The ticket that was opened from the list, and where the list was. */
let left: { eventId: string; scroll: number } | null = null;

/** The area says that it shows the new address. */
export function ticketsArrived(): void {
  arrived?.();
  arrived = null;
}

/** Names the pieces of the event's ticket on the screen, and gives back how to take the names out. */
function nameTicket(eventId: string): () => void {
  const pieces = [
    ...document.querySelectorAll<HTMLElement>(`[data-ticket-event="${CSS.escape(eventId)}"]`),
  ];
  const ticket = pieces.find((piece) => piece.offsetWidth > 0);
  if (ticket === undefined) {
    return () => undefined;
  }
  const poster = ticket.querySelector<HTMLElement>('[data-slot="cover-poster"]');
  const named: Array<[HTMLElement, string]> = [];
  // Anteriores is a poster with its words under it: only the poster is a piece of the ticket.
  if (ticket.dataset.ticketPiece === "card") {
    named.push([ticket, "ticket-card"]);
  }
  if (poster !== null) {
    named.push([poster, "ticket-poster"]);
  }
  for (const [element, name] of named) {
    element.style.viewTransitionName = name;
  }
  return () => {
    for (const [element] of named) {
      element.style.viewTransitionName = "";
    }
  };
}

/** Goes to an address of the area, with the event's ticket moving from one screen to the other. */
function goTo(href: string, eventId: string): void {
  const change = (): void => window.history.pushState(null, "", href);
  if (typeof document.startViewTransition !== "function" || !motionAllowed()) {
    change();
    return;
  }
  const leave = nameTicket(eventId);
  let settle = (): void => undefined;
  const transition = document.startViewTransition(async () => {
    const arrival = new Promise<void>((resolve) => {
      arrived = resolve;
      setTimeout(resolve, arrivalMs);
    });
    change();
    await arrival;
    leave();
    settle = nameTicket(eventId);
  });
  // Skipped (a hidden tab, another change right after): the screen has changed all the same.
  transition.ready.catch(() => undefined);
  transition.finished.catch(() => undefined).finally(() => settle());
}

export function openTicket(href: string, eventId: string): void {
  left = { eventId, scroll: window.scrollY };
  goTo(href, eventId);
}

export function closeTicket(href: string, eventId: string): void {
  goTo(href, eventId);
}

/** The person left the area: the next time, the list starts at the top. */
export function forgetReturn(): void {
  left = null;
}

/** Whether the ticket on the screen was opened from the list. */
export function openedFromList(): boolean {
  return left !== null;
}

/** The list is on the screen again: which ticket it comes back from and where it was, once. */
export function takeReturn(): { eventId: string; scroll: number } | null {
  const back = left;
  left = null;
  return back;
}
