import { ApiError } from "./api/client";
import type { Holder, HolderField, PurchaseView } from "./api/purchases";
import { isValidCpf } from "./producer/cpf";
import { digitsOnly, maskCpf } from "./producer/masks";

// Who uses each ticket (SPEC-019 §6 and §7). The names follow the API's rules (apps/api/src/holders):
// letters, at least two of them, and the capitals of a document.

/** What is typed for one ticket; the CPF with its mask. */
export type HolderDraft = Record<HolderField, string>;
export type HolderErrors = Partial<Record<HolderField, string>>;

export const emptyHolder: HolderDraft = { firstName: "", lastName: "", email: "", document: "" };

const particles = new Set(["de", "da", "do", "das", "dos", "e"]);
const nameLetters = /^[\p{L}\p{M}'’ .-]+$/u;
const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** `MARINA dos santos` as `Marina dos Santos`. */
export function tidyName(value: string, part: "first" | "last"): string {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((word, index) =>
      particles.has(word) && !(part === "first" && index === 0)
        ? word
        : word.replace(
            /(^|['’.-])(\p{L})/gu,
            (_match, before: string, letter: string) => before + letter.toLocaleUpperCase("pt-BR"),
          ),
    )
    .join(" ");
}

function nameProblem(value: string, missing: string, max: number): string | undefined {
  const name = value.trim();
  if (name === "") {
    return missing;
  }
  return nameLetters.test(name) && name.replace(/[^\p{L}]/gu, "").length >= 2 && name.length <= max
    ? undefined
    : "Use só letras, como no documento.";
}

/** What is wrong with one ticket; `others` are the rest of the order, for a CPF twice in it. */
export function holderProblems(
  draft: HolderDraft,
  requiresDocument: boolean,
  others: readonly HolderDraft[] = [],
): HolderErrors {
  const firstName = nameProblem(draft.firstName, "Digite o nome.", 60);
  const lastName = nameProblem(draft.lastName, "Digite o sobrenome.", 80);
  const email = emailShape.test(draft.email.trim()) ? undefined : "Confira o e-mail.";
  const digits = digitsOnly(draft.document);
  const document = !requiresDocument
    ? undefined
    : !isValidCpf(draft.document)
      ? "CPF inválido. Confira os números."
      : others.some((other) => digitsOnly(other.document) === digits)
        ? holderMessages.repeated
        : undefined;
  return {
    ...(firstName === undefined ? {} : { firstName }),
    ...(lastName === undefined ? {} : { lastName }),
    ...(email === undefined ? {} : { email }),
    ...(document === undefined ? {} : { document }),
  };
}

export const holderMessages = { repeated: "Este CPF já está em outro ingresso." } as const;

export const isReady = (draft: HolderDraft, requiresDocument: boolean): boolean =>
  Object.keys(holderProblems(draft, requiresDocument)).length === 0;

/** "João Pedro Teixeira", or what there is of it so far. */
export function fullName(holder: Pick<HolderDraft, "firstName" | "lastName">): string {
  return `${holder.firstName} ${holder.lastName}`.trim().replace(/\s+/g, " ");
}

export function toHolder(draft: HolderDraft, requiresDocument: boolean): Holder {
  return {
    firstName: tidyName(draft.firstName, "first"),
    lastName: tidyName(draft.lastName, "last"),
    email: draft.email.trim(),
    document: requiresDocument ? digitsOnly(draft.document) : null,
  };
}

/** One draft for each ticket of the order, from what it already has. */
export function draftsOf(purchase: Pick<PurchaseView, "holders" | "quantity">): HolderDraft[] {
  return Array.from({ length: purchase.quantity }, (_, index) => {
    const holder = purchase.holders[index];
    return holder === undefined
      ? emptyHolder
      : { ...holder, document: maskCpf(holder.document ?? "") };
  });
}

/** Every ticket has its holder, with the CPF where the event asks for it: the Pix may be created. */
export function holdersComplete(
  purchase: Pick<PurchaseView, "holders" | "quantity" | "requiresHolderDocument">,
): boolean {
  return (
    purchase.holders.length === purchase.quantity &&
    (!purchase.requiresHolderDocument ||
      purchase.holders.every((holder) => holder.document !== null))
  );
}

/** "marina@email.com", with "· CPF •••.982.247-••" when there is one. */
export function holderDetail(holder: Pick<Holder, "email" | "document">): string {
  const digits = holder.document;
  return digits === null
    ? holder.email
    : `${holder.email} · CPF •••.${digits.slice(3, 6)}.${digits.slice(6, 9)}-••`;
}

/** What the API found wrong, by the ticket's index in the order. */
export type HolderProblems = ReadonlyMap<number, HolderErrors>;

/**
 * Why the list was not saved (SPEC-019 §6): what to correct, a reservation that ended, an order that
 * already has its Pix, or no answer.
 */
export type SaveHoldersFailure =
  | { kind: "invalid"; problems: HolderProblems }
  | { kind: "expired" }
  | { kind: "moved_on" }
  | { kind: "connection" };

const serverMessages: Record<HolderField, string> = {
  firstName: "Use só letras, como no documento.",
  lastName: "Use só letras, como no documento.",
  email: "Confira o e-mail.",
  document: "CPF inválido. Confira os números.",
};

/** Why a ticket's holder did not change (SPEC-019 §6). */
export type ChangeHolderFailure =
  { kind: "invalid"; errors: HolderErrors } | { kind: "used" } | { kind: "connection" };

export function changeHolderFailure(error: unknown): ChangeHolderFailure {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "invalid_holder": {
        const { fields } = (error.body ?? {}) as { fields?: unknown };
        const wrong = Array.isArray(fields) ? fields.filter(isField) : [];
        if (wrong.length > 0) {
          return {
            kind: "invalid",
            errors: Object.fromEntries(wrong.map((field) => [field, serverMessages[field]])),
          };
        }
        break;
      }
      case "holder_document_repeated":
        return { kind: "invalid", errors: { document: holderMessages.repeated } };
      case "ticket_already_used":
        return { kind: "used" };
    }
  }
  return { kind: "connection" };
}

const isField = (value: unknown): value is HolderField =>
  typeof value === "string" && value in serverMessages;

export function saveHoldersFailure(error: unknown): SaveHoldersFailure {
  if (!(error instanceof ApiError)) {
    return { kind: "connection" };
  }
  const body = (typeof error.body === "object" && error.body !== null ? error.body : {}) as Record<
    string,
    unknown
  >;
  const problems = new Map<number, HolderErrors>();
  if (error.code === "invalid_holders" && Array.isArray(body.errors)) {
    for (const item of body.errors as Array<{ position?: unknown; field?: unknown }>) {
      if (typeof item.position === "number" && isField(item.field)) {
        const index = item.position - 1;
        problems.set(index, {
          ...problems.get(index),
          [item.field]: serverMessages[item.field],
        });
      }
    }
  }
  if (error.code === "holder_document_repeated" && Array.isArray(body.positions)) {
    for (const position of body.positions) {
      if (typeof position === "number") {
        problems.set(position - 1, { document: holderMessages.repeated });
      }
    }
  }
  if (problems.size > 0) {
    return { kind: "invalid", problems };
  }
  switch (error.code) {
    case "purchase_expired":
      return { kind: "expired" };
    case "purchase_holders_locked":
      return { kind: "moved_on" };
    default:
      return { kind: "connection" };
  }
}
