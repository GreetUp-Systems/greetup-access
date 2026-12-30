import type { EditableSection } from "./event-sections";

// The event's routes and questions (SPEC-015 §6, C1): the draft's three at /producer/events/new, the
// details' three at /producer/events/[id]/details, counted together, and the event page at
// /producer/events/[id] with ?editar=<parte>. Each question and each edition is a history entry.

export const eventsHref = "/producer/events";
/** Eventos on its Rascunhos tab, where "Terminar depois" leaves the event. */
export const draftsHref = `${eventsHref}?aba=rascunhos`;
export const newEventHref = "/producer/events/new";

/** The six questions, as the progress names them. */
export const questions = ["Nome", "Quando", "Onde", "Capa", "Ingressos", "Sobre"] as const;
/** The draft's questions; the details' come after them. */
export const DRAFT_PASSOS = 3;
export const DETAILS_PASSOS = questions.length - DRAFT_PASSOS;

const withPasso = (path: string, passo: number): string =>
  passo > 1 ? `${path}?passo=${passo}` : path;

export function newEventStepHref(passo = 1): string {
  return withPasso(newEventHref, passo);
}

export function eventHref(eventId: string): string {
  return `${eventsHref}/${encodeURIComponent(eventId)}`;
}

export function detailsHref(eventId: string, passo = 1): string {
  return withPasso(`${eventHref(eventId)}/details`, passo);
}

/** Who goes to the event (SPEC-012). */
export function participantsHref(eventId: string): string {
  return `${eventHref(eventId)}/participants`;
}

export function editHref(eventId: string, section: EditableSection): string {
  return `${eventHref(eventId)}?editar=${section}`;
}

/** The address of a question, 1 to 6; the last three need the draft. */
export function questionHref(question: number, eventId: string | null): string {
  return question <= DRAFT_PASSOS || eventId === null
    ? newEventStepHref(question)
    : detailsHref(eventId, question - DRAFT_PASSOS);
}

/** The public page of a published event, opened by "Ver página" (SPEC-016). */
export function publicEventPath(slug: string): string {
  return `/e/${encodeURIComponent(slug)}`;
}

export type EventRoute =
  | { screen: "create" }
  | { screen: "details"; eventId: string }
  | { screen: "page"; eventId: string };

/** What an address of the event's area shows; the pages of the area are one (question-scene.ts). */
export function eventRoute(pathname: string): EventRoute {
  const [segment = "new", details] = pathname.slice(eventsHref.length + 1).split("/");
  if (segment === "new") {
    return { screen: "create" };
  }
  const eventId = decodeURIComponent(segment);
  return details === "details" ? { screen: "details", eventId } : { screen: "page", eventId };
}

export type PassoRoute = { kind: "show"; passo: number } | { kind: "redirect"; passo: number };

/**
 * The passo an address shows, or the first pending one it leads to (SPEC-015 §6): a passo is open
 * once the ones before it were done; `done` counts them in a row.
 */
export function resolvePasso(asked: number, done: number, total: number): PassoRoute {
  const firstPending = Math.min(done + 1, total);
  return asked <= firstPending
    ? { kind: "show", passo: asked }
    : { kind: "redirect", passo: firstPending };
}

/**
 * What the button of a question says (C6): "Criar rascunho" on the one that creates it, "Deixar para
 * depois" while an optional one is empty, and "Concluir" on the last.
 */
export function questionAction(
  question: number,
  { created, empty }: { created: boolean; empty: boolean },
): string {
  if (question === DRAFT_PASSOS && !created) {
    return "Criar rascunho";
  }
  if (question > DRAFT_PASSOS && empty) {
    return "Deixar para depois";
  }
  return question === questions.length ? "Concluir" : "Continuar";
}
