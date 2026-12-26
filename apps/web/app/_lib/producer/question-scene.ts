import { motionAllowed } from "@access/ui/lib/motion";

// From one question to the next, in the creation of an event and in the Recebimento, and into the event
// page (SPEC-015 15G, 15H): the address changes, and what stays (the event's picture, the registration)
// goes on inside a view transition (packages/ui, create-event.css).

/** The screen has not come by then: it changes without the movement. */
const arrivalMs = 500;

const names = {
  art: "event-art",
  card: "registration-card",
  question: "event-question",
  action: "event-action",
} as const;

let arrived: (() => void) | null = null;

/** The screen says that it shows the new address. */
export function sceneArrived(): void {
  arrived?.();
  arrived = null;
}

/** Names the pieces that are in sight, and gives back how to take the names out. */
function namePieces(touched?: HTMLElement | null): () => void {
  const named: HTMLElement[] = [];
  for (const [piece, name] of Object.entries(names)) {
    const element =
      piece === "art" && touched
        ? touched
        : [...document.querySelectorAll<HTMLElement>(`[data-scene="${piece}"]`)].find(
            (candidate) => candidate.offsetWidth > 0,
          );
    if (element !== undefined) {
      element.style.viewTransitionName = name;
      named.push(element);
    }
  }
  return () => {
    for (const element of named) {
      element.style.viewTransitionName = "";
    }
  };
}

/**
 * Changes the address with the event's picture moving from one screen to the other. `direction` is the
 * way the questions go: 1 to the next, -1 to the one before. `touched` is the poster of the list that
 * grows into the page.
 */
export function questionScene(
  change: () => void,
  { direction = 1, touched = null }: { direction?: -1 | 1; touched?: HTMLElement | null } = {},
): void {
  const go = (): void => {
    change();
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  if (typeof document.startViewTransition !== "function" || !motionAllowed()) {
    go();
    return;
  }
  document.documentElement.style.setProperty("--scene-direction", String(direction));
  const leave = namePieces(touched);
  let settle = (): void => undefined;
  const transition = document.startViewTransition(async () => {
    const arrival = new Promise<void>((resolve) => {
      arrived = resolve;
      setTimeout(resolve, arrivalMs);
    });
    go();
    await arrival;
    leave();
    settle = namePieces();
  });
  // Skipped (a hidden tab, another change right after): the screen has changed all the same.
  transition.ready.catch(() => undefined);
  transition.finished.catch(() => undefined).finally(() => settle());
}
