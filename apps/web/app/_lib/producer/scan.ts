import { ApiError } from "../api/client";
import type { CheckInResult, EntryTicket } from "../api/entry";
import { formatClock, formatHour } from "../format";

/** Without an answer in this time, the reading is "Sem conexão" (SPEC-009 §8). */
export const READING_TIMEOUT_MS = 8_000;
/** How long "Entrada liberada" stays before the next ticket, when there is no name to check (C1). */
export const NEXT_TICKET_MS = 2_200;
/** A code out of the viewfinder for this long can be read again. */
const GONE_MS = 1_500;

export type ScanOutcome =
  | CheckInResult
  | { result: "offline" }
  | { result: "closed"; reason: "not_open" | "closed" | "no_door"; at: string | null };

const ticketPattern = /^AT1\.[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/;

/** The shape of a ticket's QR code (SPEC-008 §6): anything else is not worth asking the API. */
export function looksLikeTicket(text: string): boolean {
  return ticketPattern.test(text);
}

const textField = (body: unknown, field: string): string | null => {
  const value =
    typeof body === "object" && body !== null ? (body as Record<string, unknown>)[field] : null;
  return typeof value === "string" ? value : null;
};

/** What a reading that got no result means at the door. */
export function scanFailure(error: unknown): ScanOutcome {
  if (error instanceof ApiError && error.status === 409) {
    switch (error.code) {
      case "door_closed":
        return { result: "closed", reason: "closed", at: textField(error.body, "closesAt") };
      case "door_not_open":
        return { result: "closed", reason: "not_open", at: textField(error.body, "opensAt") };
      case "event_without_door":
        return { result: "closed", reason: "no_door", at: null };
    }
  }
  return { result: "offline" };
}

/**
 * Whether the result leaves by itself. With the holder's name on it, it stays: whoever is at the door
 * compares it with a document, and says when to go on (SPEC-019 T7).
 */
export const leavesAlone = (outcome: ScanOutcome): boolean =>
  outcome.result === "admitted" && outcome.ticket.holderName === null;

export interface ScanMessage {
  title: string;
  description?: string;
  holderName?: string;
  instruction?: string;
  ticket?: { code: string; ticketType: string; document?: string };
  note?: string;
  action: string;
}

const next = "Próximo ingresso";

/** The ticket on the result, with who uses it. */
function onResult({ code, ticketType, holderName, holderDocumentMasked }: EntryTicket) {
  return {
    ticket: {
      code,
      ticketType,
      ...(holderDocumentMasked === null ? {} : { document: holderDocumentMasked }),
    },
    ...(holderName === null ? {} : { holderName }),
  };
}

/** The words of Resultado do leitor (Figma 119:447). */
export function scanMessage(outcome: ScanOutcome): ScanMessage {
  switch (outcome.result) {
    case "admitted":
      return {
        title: "Entrada liberada",
        ...(outcome.ticket.holderName === null
          ? { description: "Ingresso válido" }
          : {
              instruction:
                outcome.ticket.holderDocumentMasked === null
                  ? "Confira com o documento da pessoa."
                  : "Este evento pede CPF: confira o nome e o número.",
            }),
        ...onResult(outcome.ticket),
        action: next,
      };
    case "already_used":
      return {
        title: "Já utilizado",
        description: "Este ingresso já entrou",
        ...onResult(outcome.ticket),
        note: `Usado às ${formatClock(outcome.checkedInAt)}`,
        action: next,
      };
    case "other_event":
      return {
        title: "Outro evento",
        description: `Este ingresso é de ${outcome.eventName}`,
        ...onResult(outcome.ticket),
        action: next,
      };
    case "invalid":
      return {
        title: "Ingresso inválido",
        description: "Este código não vale nesta entrada",
        action: next,
      };
    case "offline":
      return {
        title: "Sem conexão",
        description: "Não deu para conferir este ingresso",
        action: "Tentar de novo",
      };
    case "closed":
      return {
        title: "Porta fechada",
        description:
          outcome.at === null
            ? "Este evento não está recebendo ninguém"
            : outcome.reason === "not_open"
              ? `A entrada abre às ${formatHour(outcome.at)}`
              : `A entrada fechou às ${formatHour(outcome.at)}`,
        action: "Voltar",
      };
  }
}

/**
 * Keeps a code that stays in front of the camera from being read again and again: it has to leave the
 * viewfinder first.
 */
export class RepeatGuard {
  private last: string | null = null;
  private seenAt = 0;

  accepts(text: string, now: number): boolean {
    const staying = text === this.last && now - this.seenAt < GONE_MS;
    this.last = text;
    this.seenAt = now;
    return !staying;
  }

  /** The camera reads again after a result: what was in front of it may still be there. */
  resume(now: number): void {
    this.seenAt = now;
  }
}

/** The digits a person types, as the ticket shows them: "42" is AX-0042. */
export function typedCode(digits: string): string {
  return `AX-${String(Number(digits)).padStart(4, "0")}`;
}
