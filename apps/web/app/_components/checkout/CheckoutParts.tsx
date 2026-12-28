import { Button } from "@access/ui/components/button";
import { EventThumbnail } from "@access/ui/components/event-cover";
import { HolderRow } from "@access/ui/components/holder-ticket";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@access/ui/components/item";
import { Check, QrCode, User } from "lucide-react";

import type { Holder, PurchaseView } from "../../_lib/api/purchases";
import { formatEventStart } from "../../_lib/format";
import { fullName, holderDetail } from "../../_lib/holders";

/** "Sáb, 12 de outubro, 21h · Casa Fluida": the date and the place, without the city (SPEC-014 §7). */
export function eventLine(event: PurchaseView["event"]): string {
  const start = formatEventStart(event.startsAt);
  return event.venueName === null ? start : `${start} · ${event.venueName}`;
}

/** Figma: Evento, the order's event on the desktop (150:2242 Linha; 150:2370). */
export function EventCard({ event }: { event: PurchaseView["event"] }) {
  return (
    <section className="flex items-center gap-4 rounded-lg border border-border-subtle bg-bg-surface p-5">
      <EventThumbnail />
      <div className="flex min-w-0 flex-col gap-0-5">
        <h2 className="truncate type-heading-h4 text-text-primary">{event.name}</h2>
        <p className="truncate type-body-m text-text-secondary">{eventLine(event)}</p>
      </div>
    </section>
  );
}

/** Figma: Titulares, who uses each ticket, to check before the payment (724:3998, 725:4397). */
export function HoldersCard({
  holders,
  onEdit,
}: {
  holders: readonly Holder[];
  onEdit: (index: number) => void;
}) {
  return (
    <section className="rounded-lg border border-border-subtle bg-bg-surface px-4 pt-4 pb-1 md:px-5">
      <h2 className="type-body-l-strong text-text-primary">Titulares</h2>
      <ul className="flex flex-col">
        {holders.map((holder, index) => {
          const name = fullName(holder);
          return (
            <HolderRow
              key={index}
              number={index + 1}
              name={name}
              detail={holderDetail(holder)}
              action={
                <Button
                  variant="ghost"
                  size="s"
                  className="-mr-2"
                  aria-label={`Editar o ingresso ${index + 1}, ${name}`}
                  onClick={() => onEdit(index)}
                >
                  Editar
                </Button>
              }
            />
          );
        })}
      </ul>
    </section>
  );
}

/** Figma: Conta, where the tickets will be (Item de lista, compact on the phone). */
export function AccountCard({ email, quantity }: { email: string; quantity: number }) {
  const kept =
    quantity === 1
      ? "O ingresso fica salvo nessa conta"
      : `Os ${quantity} ingressos ficam salvos nessa conta`;
  return (
    <div className="rounded-lg border border-border-subtle bg-bg-surface">
      <Item size="compact" className="md:hidden">
        <ItemMedia>
          <User />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{email}</ItemTitle>
          <ItemDescription>{kept}</ItemDescription>
        </ItemContent>
      </Item>
      <Item className="hidden md:flex">
        <ItemMedia>
          <User />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{email}</ItemTitle>
          <ItemDescription>{kept}</ItemDescription>
        </ItemContent>
      </Item>
    </div>
  );
}

/** Figma: Forma de pagamento, the only one, already chosen (desktop). */
export function PixMethodCard() {
  return (
    <div className="hidden rounded-lg border border-border-subtle bg-bg-surface md:block">
      <Item selected>
        <ItemMedia>
          <QrCode />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Pix</ItemTitle>
          <ItemDescription>Aprovação na hora, sem cartão</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Check aria-hidden />
        </ItemActions>
      </Item>
    </div>
  );
}
