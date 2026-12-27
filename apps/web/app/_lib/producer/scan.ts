import { ApiError } from "../api/client";
import type { CheckInResult, EntryTicket } from "../api/entry";
import { formatClock, formatHour } from "../format";

/** Without an answer in this time, the reading is "Sem conexão" (SPEC-009 §8). */
export const READING_TIMEOUT_MS = 8_000;
/** How long "Entrada liberada" stays before the next ticket (C1). */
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

export interface ScanMessage {
  title: string;
  description: string;
  ticket?: EntryTicket;
  note?: string;
  action: string;
}

const next = "Próximo ingresso";

/** The words of Resultado do leitor (Figma 119:447). */
export function scanMessage(outcome: ScanOutcome): ScanMessage {
  switch (outcome.result) {
    case "admitted":
      return {
        title: "Entrada liberada",
        description: "Ingresso válido",
        ticket: outcome.ticket,
        action: next,
      };
    case "already_used":
      return {
        title: "Já utilizado",
        description: "Este ingresso já entrou",
        ticket: outcome.ticket,
        note: `Usado às ${formatClock(outcome.checkedInAt)}`,
        action: next,
      };
    case "other_event":
      return {
        title: "Outro evento",
        description: `Este ingresso é de ${outcome.eventName}`,
        ticket: outcome.ticket,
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
