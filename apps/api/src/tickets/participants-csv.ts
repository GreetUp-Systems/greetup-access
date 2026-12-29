import { salesTimeZone } from "../producers/producer-sales.types";
import { type ParticipantRecord } from "./participants.types";
import { ticketCode } from "./ticket-code";

const moment = new Intl.DateTimeFormat("pt-BR", {
  timeZone: salesTimeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const written = (instant: Date | null): string =>
  instant === null ? "" : moment.format(instant).replace(",", "");

/** A cell: what a spreadsheet would run as a formula is kept as text. */
function cell(value: string | null): string {
  const text = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * The list as a spreadsheet (SPEC-012 P5): `;` and the UTF-8 mark, which Excel in Portuguese opens as it is.
 * The CPF, always masked, has a column only in an event that asks for it.
 */
export function participantsCsv(
  participants: readonly ParticipantRecord[],
  { withDocument }: { withDocument: boolean },
): string {
  const columns: Array<[string, (participant: ParticipantRecord) => string | null]> = [
    ["Nome", ({ firstName }) => firstName],
    ["Sobrenome", ({ lastName }) => lastName],
    ["E-mail", ({ email }) => email],
    ...(withDocument
      ? [
          ["CPF", ({ documentMasked }) => documentMasked] satisfies [
            string,
            (participant: ParticipantRecord) => string | null,
          ],
        ]
      : []),
    ["Tipo de ingresso", ({ ticketType }) => ticketType],
    ["Código", ({ tokenId }) => (tokenId === null ? null : ticketCode(tokenId))],
    ["Compra", ({ purchasedAt }) => written(purchasedAt)],
    ["Entrada", ({ checkedInAt }) => written(checkedInAt)],
  ];
  const lines = [
    columns.map(([title]) => title),
    ...participants.map((participant) => columns.map(([, value]) => cell(value(participant)))),
  ];
  return `\uFEFF${lines.map((line) => `${line.join(";")}\r\n`).join("")}`;
}
