import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@access/ui/components/item";
import { Calendar, ChevronRight, MapPin } from "lucide-react";

import type { PublicEvent } from "../../_lib/api/events";
import { formatEventEnd, formatEventStart } from "../../_lib/format";

type EventWhenAndWhere = Pick<
  PublicEvent,
  "startsAt" | "endsAt" | "venueName" | "address" | "city"
>;

/** Figma: Informações. Compact rows on the phone; a card of comfortable rows on the desktop. */
export function EventInfo({ event }: { event: EventWhenAndWhere }) {
  const end = formatEventEnd(event.startsAt, event.endsAt);
  const city = event.city === null ? null : `${event.city.name}, ${event.city.uf}`;
  const [place = null, ...details] = [event.venueName, event.address, city].filter(
    (part) => part !== null && part !== "",
  );
  const placeDetail = details.length === 0 ? null : details.join(" · ");
  const mapsUrl =
    place === null
      ? null
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          [place, ...details].join(", "),
        )}`;

  const rows = (size: "compact" | "comfortable") => (
    <>
      <Item size={size} divider={place !== null}>
        <ItemMedia>
          <Calendar />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{formatEventStart(event.startsAt)}</ItemTitle>
          {end !== null ? <ItemDescription>{end}</ItemDescription> : null}
        </ItemContent>
      </Item>
      {place !== null && mapsUrl !== null ? (
        <Item size={size} asChild>
          <a href={mapsUrl} target="_blank" rel="noreferrer">
            <ItemMedia>
              <MapPin />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{place}</ItemTitle>
              {placeDetail !== null ? <ItemDescription>{placeDetail}</ItemDescription> : null}
            </ItemContent>
            <ItemActions>
              <ChevronRight aria-hidden />
            </ItemActions>
          </a>
        </Item>
      ) : null}
    </>
  );

  return (
    <>
      <div className="flex flex-col md:hidden">{rows("compact")}</div>
      <div className="hidden flex-col rounded-lg border border-border-subtle bg-bg-surface py-1 md:flex">
        {rows("comfortable")}
      </div>
    </>
  );
}
