import type { TicketType } from "../api/producer-events";
import { formatShortPrice } from "../format";
import { cityLabel, type DraftForm } from "./event-form";
import { parseClockTime } from "./event-schedule";
import { fieldDay, shortDay } from "./event-when";

// What the event that takes shape already shows (SPEC-015 C2): each answer, or null for its bone.

export interface PreviewTexts {
  name: string | null;
  when: string | null;
  place: string | null;
  price: { label: string; value: string } | null;
}

export function previewTexts(
  form: Pick<DraftForm, "name" | "startDate" | "startTime" | "venueName" | "city">,
  ticketTypes: readonly Pick<TicketType, "priceCents">[],
): PreviewTexts {
  const day = fieldDay(form.startDate);
  const time = parseClockTime(form.startTime) === null ? null : form.startTime;
  const place = [
    form.venueName.trim() === "" ? null : form.venueName.trim(),
    form.city === null ? null : cityLabel(form.city),
  ].filter((part) => part !== null);
  return {
    name: form.name.trim() === "" ? null : form.name.trim(),
    when: day === null ? null : [shortDay(day), time].filter((part) => part !== null).join(" · "),
    place: place.length === 0 ? null : place.join(" · "),
    price:
      ticketTypes.length === 0
        ? null
        : {
            label: ticketTypes.length === 1 ? "Ingresso" : "A partir de",
            value: formatShortPrice(Math.min(...ticketTypes.map((type) => type.priceCents))),
          },
  };
}
