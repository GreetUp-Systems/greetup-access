import type { City, EventCategory } from "../api/producer";
import type { CreateEventInput, EventDetail, UpdateEventInput } from "../api/producer-events";
import {
  emptySchedule,
  type ScheduleFields,
  scheduleFromEvent,
  scheduleProblems,
  scheduleToIso,
} from "./event-schedule";
import { seatsInTypes } from "./ticket-types";

// The fields of an event as the producer fills them (SPEC-015 §6, C1): the draft's three questions
// (name and category, when, where and how many people) and the texts, checked when leaving a field and
// on "Continuar", and turned into what the API takes.

/** Where the event is: the place, the city of the IBGE base and the address (street and number). */
export interface LocationForm {
  venueName: string;
  city: City | null;
  address: string;
}

export const emptyLocation: LocationForm = { venueName: "", city: null, address: "" };

/** The draft as answered in its three questions; kept in the page's memory until "Criar rascunho". */
export interface DraftForm extends ScheduleFields, LocationForm {
  name: string;
  category: EventCategory | null;
  /** Digits only (maskWholeNumber). */
  capacity: string;
}

export const emptyDraft: DraftForm = {
  name: "",
  category: null,
  ...emptySchedule,
  ...emptyLocation,
  capacity: "",
};

const textOrNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());

/** The messages of the event's fields (SPEC-015 §6). */
export const eventMessages = {
  name: "Escreva o nome do evento.",
  category: "Escolha uma categoria.",
  capacity: "Informe quantas pessoas o evento comporta.",
  /** A published event: the capacity never goes below the ticket types. */
  capacityBelowTypes: (seats: number) =>
    `Os tipos já somam ${seats} lugares. Use ${seats} ou mais.`,
  /** The CPF of the holders, asked for too late (SPEC-019 T6). */
  holderDocument:
    "Já há ingresso reservado ou vendido, e quem comprou não informou o CPF. Ele não pode mais ser ligado.",
} as const;

export type DraftField = keyof DraftForm;

/** Question 1, Nome. */
export function nameProblems(
  form: Pick<DraftForm, "name" | "category">,
): Partial<Record<"name" | "category", string>> {
  const problems: Partial<Record<"name" | "category", string>> = {};
  if (form.name.trim() === "") {
    problems.name = eventMessages.name;
  }
  if (form.category === null) {
    problems.category = eventMessages.category;
  }
  return problems;
}

/**
 * Question 3, how many people fit: a whole number from 1, never below the seats of the types
 * (`minimum`). The place, the city and the address may stay empty until the publication.
 */
export function capacityProblem(value: string, minimum = 0): string | null {
  const capacity = Number(value);
  if (value.trim() === "" || !Number.isInteger(capacity) || capacity < 1) {
    return eventMessages.capacity;
  }
  return capacity < minimum ? eventMessages.capacityBelowTypes(minimum) : null;
}

/** The problems of one question of the draft, by field; `seats` are the ones its types take. */
export function draftPassoProblems(
  form: DraftForm,
  passo: number,
  now: Date = new Date(),
  seats = 0,
): Partial<Record<DraftField, string>> {
  if (passo === 1) {
    return nameProblems(form);
  }
  if (passo === 2) {
    return scheduleProblems(form, now);
  }
  const capacity = capacityProblem(form.capacity, seats);
  return capacity === null ? {} : { capacity };
}

/** How many questions of the draft are right, in a row (0 to 3). */
export function draftPassosDone(form: DraftForm, now: Date = new Date()): number {
  let done = 0;
  for (const passo of [1, 2, 3]) {
    if (Object.keys(draftPassoProblems(form, passo, now)).length > 0) {
      break;
    }
    done += 1;
  }
  return done;
}

/** "Criar rascunho": the draft's three questions, once they are right. */
export function createEventInput(form: DraftForm, now: Date = new Date()): CreateEventInput | null {
  const schedule = scheduleToIso(form);
  if (draftPassosDone(form, now) < 3 || schedule === null || form.category === null) {
    return null;
  }
  const venueName = textOrNull(form.venueName);
  const address = textOrNull(form.address);
  return {
    name: form.name.trim(),
    category: form.category,
    startsAt: schedule.startsAt,
    ...(schedule.endsAt === null ? {} : { endsAt: schedule.endsAt }),
    capacity: Number(form.capacity),
    ...(venueName === null ? {} : { venueName }),
    ...(form.city === null ? {} : { cityCode: form.city.code }),
    ...(address === null ? {} : { address }),
  };
}

/** The draft's fields of an event, to edit them or to go back to the creation. */
export function draftFromEvent(event: EventDetail): DraftForm {
  return {
    name: event.name,
    category: event.category,
    ...scheduleFromEvent(event),
    ...locationFromEvent(event),
    capacity: String(event.capacity),
  };
}

/**
 * Only what changed in the draft's fields (the third question after the draft exists, and the edition
 * of Nome e categoria, Data e horário and Lotação). Dates are compared as
 * instants, so the same time typed again is no change; an emptied end is cleared.
 */
export function draftChanges(event: EventDetail, form: Partial<DraftForm>): UpdateEventInput {
  const changes: UpdateEventInput = {};
  if (form.name !== undefined && form.name.trim() !== event.name) {
    changes.name = form.name.trim();
  }
  if (form.category !== undefined && form.category !== null && form.category !== event.category) {
    changes.category = form.category;
  }
  if (
    form.startDate !== undefined &&
    form.startTime !== undefined &&
    form.endDate !== undefined &&
    form.endTime !== undefined
  ) {
    const schedule = scheduleToIso({
      startDate: form.startDate,
      startTime: form.startTime,
      endDate: form.endDate,
      endTime: form.endTime,
    });
    if (schedule !== null) {
      if (Date.parse(schedule.startsAt) !== Date.parse(event.startsAt)) {
        changes.startsAt = schedule.startsAt;
      }
      const sameEnd =
        schedule.endsAt === null
          ? event.endsAt === null
          : event.endsAt !== null && Date.parse(schedule.endsAt) === Date.parse(event.endsAt);
      if (!sameEnd) {
        changes.endsAt = schedule.endsAt;
      }
    }
  }
  if (form.capacity !== undefined && Number(form.capacity) !== event.capacity) {
    changes.capacity = Number(form.capacity);
  }
  if (form.venueName !== undefined && form.city !== undefined && form.address !== undefined) {
    Object.assign(
      changes,
      locationChanges(event, {
        venueName: form.venueName,
        city: form.city,
        address: form.address,
      }),
    );
  }
  return changes;
}

/** The minimum capacity of an event: the seats of its types (SPEC-004 §5, SPEC-015 §6). */
export function minimumCapacity(event: EventDetail): number {
  return seatsInTypes(event.ticketTypes);
}

/** Less and more people: in tens, in fifties from 100 and in hundreds from 1.000 (SPEC-015 §6). */
export function stepCapacity(value: string, direction: -1 | 1): string {
  const capacity = Number(value) || 0;
  // Coming down, the size of the step is the one of where it lands: 100 goes to 90, not to 50.
  const from = direction === 1 ? capacity : capacity - 1;
  const step = from >= 1000 ? 100 : from >= 100 ? 50 : 10;
  return String(Math.max(10, capacity + direction * step));
}

export function locationFromEvent(event: EventDetail): LocationForm {
  return { venueName: event.venueName ?? "", city: event.city, address: event.address ?? "" };
}

/** Only what changed; the city is replaced, never cleared (SPEC-015 §6). */
export function locationChanges(event: EventDetail, form: LocationForm): UpdateEventInput {
  const changes: UpdateEventInput = {};
  const venueName = textOrNull(form.venueName);
  if (venueName !== event.venueName) {
    changes.venueName = venueName;
  }
  if (form.city !== null && form.city.code !== event.city?.code) {
    changes.cityCode = form.city.code;
  }
  const address = textOrNull(form.address);
  if (address !== event.address) {
    changes.address = address;
  }
  return changes;
}

/** Question 6, Sobre. */
export interface TextsForm {
  description: string;
  refundPolicy: string;
}

export function textsFromEvent(event: EventDetail): TextsForm {
  return { description: event.description ?? "", refundPolicy: event.refundPolicy ?? "" };
}

export function textsChanges(event: EventDetail, form: TextsForm): UpdateEventInput {
  const changes: UpdateEventInput = {};
  const description = textOrNull(form.description);
  if (description !== event.description) {
    changes.description = description;
  }
  const refundPolicy = textOrNull(form.refundPolicy);
  if (refundPolicy !== event.refundPolicy) {
    changes.refundPolicy = refundPolicy;
  }
  return changes;
}

/** "Campinas, SP": a city as the search and the summary show it. */
export function cityLabel(city: City): string {
  return `${city.name}, ${city.uf}`;
}
