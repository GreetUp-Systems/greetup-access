import { EventThumbnail } from "@access/ui/components/event-cover";
import { ReservationTime } from "@access/ui/components/reservation-time";
import type { ReactNode } from "react";

import type { PurchaseView } from "../../_lib/api/purchases";
import { formatEventStart, formatPrice } from "../../_lib/format";
import { useRemaining } from "./useRemaining";

const reservationSeconds = 10 * 60;

/** How long the order's tickets are still held, while it waits for the Pix. */
export function OrderTime({ purchase, className }: { purchase: PurchaseView; className?: string }) {
  const seconds = useRemaining(purchase.reservedUntil);
  return seconds === null ? null : (
    <ReservationTime
      seconds={seconds}
      total={reservationSeconds}
      {...(className === undefined ? {} : { className })}
    />
  );
}

/**
 * Figma: Resumo do pedido, beside the step on the desktop (150:2315; with the event in 725:3919). One
 * service fee line, paid by the buyer (SPEC-014 §8).
 */
export function OrderSummary({
  purchase,
  withEvent = false,
  children,
}: {
  purchase: PurchaseView;
  /** The event, where the page does not show it. */
  withEvent?: boolean;
  /** The step's action. */
  children?: ReactNode;
}) {
  return (
    <aside className="hidden md:block md:w-1/3 md:shrink-0">
      <section
        aria-label="Resumo do pedido"
        className="flex flex-col rounded-lg border border-border-subtle bg-bg-surface py-6"
      >
        <h2 className="px-6 pb-3 type-heading-h4 text-text-primary">Resumo do pedido</h2>
        {withEvent ? (
          <div className="flex items-center gap-4 px-6 pt-2 pb-4">
            <EventThumbnail />
            <div className="flex min-w-0 flex-col gap-0-5">
              <p className="truncate type-heading-h4 text-text-primary">{purchase.event.name}</p>
              <p className="truncate type-body-m text-text-secondary">
                {formatEventStart(purchase.event.startsAt)}
              </p>
            </div>
          </div>
        ) : null}
        <div className="flex justify-between px-6 py-1-5">
          <span className="type-body-m text-text-primary">
            {purchase.quantity} × {purchase.ticketType.name}
          </span>
          <span className="type-body-m-strong text-text-primary tabular-nums">
            {formatPrice(purchase.subtotalCents)}
          </span>
        </div>
        <div className="flex justify-between px-6 pt-1-5 pb-3">
          <span className="type-body-m text-text-secondary">Taxa de serviço</span>
          <span className="type-body-m text-text-secondary tabular-nums">
            {formatPrice(purchase.serviceFeeCents ?? 0)}
          </span>
        </div>
        <div className="h-px bg-border-subtle" />
        <div className="flex items-center justify-between px-6 pt-4">
          <span className="type-body-l-strong text-text-primary">Total</span>
          <span className="type-heading-h2 text-text-primary">
            {formatPrice(purchase.totalCents ?? purchase.subtotalCents)}
          </span>
        </div>
        {children}
      </section>
    </aside>
  );
}
