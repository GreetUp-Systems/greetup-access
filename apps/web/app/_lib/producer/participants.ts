import type { Participant, Participants, ParticipantsFilter } from "../api/participants";
import { formatClock, formatHour, formatNearDay, formatShortDayMonth } from "../format";
import { formatCount } from "./ticket-types";

/** What the producer has chosen over the list (SPEC-012 §6). */
export interface ParticipantsChoice {
  query: string;
  entry: "all" | "entered" | "not_entered";
  /** Null for every type. */
  ticketTypeId: string | null;
}

export const everyone: ParticipantsChoice = { query: "", entry: "all", ticketTypeId: null };

/** The door has opened at least once: only then it makes sense to say who has not come in. */
export const hasEntries = (door: Participants["door"]): boolean =>
  door === "open" || door === "closed";

/** The choice as the API reads it; the entry only counts once the door has opened. */
export function participantsFilter(
  { query, entry, ticketTypeId }: ParticipantsChoice,
  door: Participants["door"],
): ParticipantsFilter {
  const text = query.trim();
  return {
    ...(text === "" ? {} : { query: text }),
    ...(entry === "all" || !hasEntries(door) ? {} : { entry }),
    ...(ticketTypeId === null ? {} : { ticketTypeId }),
  };
}

/** "Não entraram" while the door is open; after it, they did not come. */
export function missingLabels(door: Participants["door"]): { many: string; one: string } {
  return door === "closed"
    ? { many: "Não vieram", one: "Não veio" }
    : { many: "Não entraram", one: "Não entrou" };
}

/** "48 ingressos vendidos · Hoje, 23h". */
export function participantsSummary(total: number, startsAt: string, now: Date): string {
  const sold =
    total === 0
      ? "Nenhum ingresso vendido"
      : total === 1
        ? "1 ingresso vendido"
        : `${formatCount(total)} ingressos vendidos`;
  return `${sold} · ${formatNearDay(startsAt, now)}, ${formatHour(startsAt)}`;
}

/** "21 dez, 8:16". */
export const purchaseMoment = (iso: string): string =>
  `${formatShortDayMonth(iso)}, ${formatClock(iso)}`;

const plain = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");

/** The letter the person is under; "#" for a ticket without a holder, at the end of the list. */
export function initialOf({ holderName }: Pick<Participant, "holderName">): string {
  return holderName === null ? "#" : plain(holderName).charAt(0).toLocaleUpperCase("pt-BR");
}

/** The text cut where the words of the search are, whatever the accents, to mark them on the screen. */
export function foundParts(text: string, query: string): Array<{ text: string; found: boolean }> {
  // Letter by letter, so that a position without accents is the same position in the text.
  const letters = [...text.normalize("NFC")];
  const flat = letters.map((letter) => plain(letter).charAt(0) || " ").join("");
  const found = letters.map(() => false);
  for (const word of plain(query).split(/\s+/)) {
    for (let at = flat.indexOf(word); word !== "" && at >= 0; at = flat.indexOf(word, at + 1)) {
      found.fill(true, at, at + word.length);
    }
  }
  const parts: Array<{ text: string; found: boolean }> = [];
  letters.forEach((letter, index) => {
    const last = parts.at(-1);
    if (last !== undefined && last.found === found[index]) {
      last.text += letter;
    } else {
      parts.push({ text: letter, found: found[index] === true });
    }
  });
  return parts;
}

/** What goes in the file, under the title of the window: "32 participantes, não entraram, Pista". */
export function exportSummary(
  choice: ParticipantsChoice,
  { door, counts, ticketTypes }: Pick<Participants, "door" | "counts" | "ticketTypes">,
): { count: number; text: string } {
  const entry = hasEntries(door) ? choice.entry : "all";
  const count =
    entry === "all"
      ? counts.all
      : entry === "entered"
        ? counts.entered
        : counts.all - counts.entered;
  const type = ticketTypes.find(({ id }) => id === choice.ticketTypeId)?.name;
  const query = choice.query.trim();
  return {
    count,
    text: [
      count === 1 ? "1 participante" : `${formatCount(count)} participantes`,
      ...(entry === "all"
        ? []
        : [
            entry === "entered"
              ? "só quem entrou"
              : door === "closed"
                ? "só quem não veio"
                : "só quem não entrou",
          ]),
      ...(type === undefined ? [] : [`só ${type}`]),
      ...(query === "" ? [] : [`busca “${query}”`]),
    ].join(", "),
  };
}

/** The columns of the spreadsheet, as the API writes them (participants-csv.ts). */
export function exportColumns(withDocument: boolean): string {
  return `nome, sobrenome, e-mail,${withDocument ? " CPF com parte oculta," : ""} tipo de ingresso, código, data da compra e hora da entrada.`;
}

/** The first people of a new reading over the list that was longer than it. */
export function withReading(before: Participants | null, reading: Participants): Participants {
  if (before === null || before.items.length <= reading.items.length) {
    return reading;
  }
  const read = new Set(reading.items.map(({ ticketId }) => ticketId));
  return {
    ...reading,
    items: [
      ...reading.items,
      ...before.items.slice(reading.items.length).filter(({ ticketId }) => !read.has(ticketId)),
    ],
    nextCursor: before.nextCursor,
  };
}

/** Who has gone in since the reading before. */
export function newlyEntered(before: Participants | null, after: Participants): string[] {
  if (before === null) {
    return [];
  }
  const missing = new Set(
    before.items.filter((item) => item.checkedInAt === null).map(({ ticketId }) => ticketId),
  );
  return after.items
    .filter((item) => item.checkedInAt !== null && missing.has(item.ticketId))
    .map(({ ticketId }) => ticketId);
}
