import type { EventDetail } from "../api/producer-events";
import { categoryLabels } from "../event-categories";
import { cityLabel } from "./event-form";
import { isoToBrasilia } from "./event-schedule";
import { daysLeftText, fieldDay, shortDay } from "./event-when";
import { formatCount } from "./ticket-types";

// The parts of the event page (SPEC-015 §6, C7, C8): each one is edited by touching it, in a window at
// `?editar=<parte>`. The ticket types are edited one by one, in the window of the type.

export const editableSections = [
  "nome",
  "data",
  "capacidade",
  "titulares",
  "local",
  "capa",
  "descricao",
] as const;
export type EditableSection = (typeof editableSections)[number];

/** `?editar=` as a part, or null for anything else. */
export function parseSection(value: string | null): EditableSection | null {
  return editableSections.find((section) => section === value) ?? null;
}

/** The title of the window that edits a part. */
export const sectionTitles: Record<EditableSection, string> = {
  nome: "Nome e categoria",
  data: "Data e horário",
  capacidade: "Lotação",
  titulares: "Dados de quem vai",
  local: "Local",
  capa: "Capa",
  descricao: "Descrição e reembolso",
};

export interface PartTexts {
  value: string;
  detail: string;
  /** The detail says what is missing to publish. */
  missing: boolean;
}

const lowerFirst = (text: string): string =>
  text.charAt(0).toLocaleLowerCase("pt-BR") + text.slice(1);

const part = (value: string, detail: string, missing = false): PartTexts => ({
  value,
  detail,
  missing,
});

/** "Seg, 12 out · 21:00" and "Até ter, 13 out, 02:00 · faltam 7 dias". */
export function whenPart(event: Pick<EventDetail, "startsAt" | "endsAt">, now: Date): PartTexts {
  const start = isoToBrasilia(event.startsAt);
  const startDay = fieldDay(start.date);
  const end = event.endsAt === null ? null : isoToBrasilia(event.endsAt);
  const endDay = end === null ? null : fieldDay(end.date);
  const left = daysLeftText(startDay, now);
  const details = [
    end === null || endDay === null ? null : `Até ${lowerFirst(shortDay(endDay))}, ${end.time}`,
    left === null ? "Já passou" : left,
  ].filter((text) => text !== null);
  return part(
    `${startDay === null ? start.date : shortDay(startDay)} · ${start.time}`,
    details.map((text, index) => (index === 0 ? text : lowerFirst(text))).join(" · "),
  );
}

export function namePart(event: Pick<EventDetail, "name" | "category">): PartTexts {
  return event.category === null
    ? part(event.name, "Falta a categoria", true)
    : part(event.name, categoryLabels[event.category]);
}

/** The place, with the address and the city under it. */
export function placePart(event: Pick<EventDetail, "venueName" | "city" | "address">): PartTexts {
  if (event.city === null) {
    return part(event.venueName ?? "Local", "Falta a cidade", true);
  }
  const city = cityLabel(event.city);
  if (event.venueName === null) {
    return part(city, event.address ?? "Sem local nem endereço");
  }
  return part(event.venueName, [event.address, city].filter((text) => text !== null).join(" · "));
}

export function capacityPart(event: Pick<EventDetail, "capacity">): PartTexts {
  return part(
    `${formatCount(event.capacity)} ${event.capacity === 1 ? "pessoa" : "pessoas"}`,
    "Lotação",
  );
}

/** What each buyer fills in for each ticket, before paying (SPEC-019 T2). */
export function holdersPart(event: Pick<EventDetail, "requiresHolderDocument">): PartTexts {
  return part(
    event.requiresHolderDocument ? "Nome, sobrenome, e-mail e CPF" : "Nome, sobrenome e e-mail",
    sectionTitles.titulares,
  );
}
