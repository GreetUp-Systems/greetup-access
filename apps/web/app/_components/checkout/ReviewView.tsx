"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { EventThumbnail } from "@access/ui/components/event-cover";
import { FloatingBar } from "@access/ui/components/floating-bar";
import { TopBar } from "@access/ui/components/top-bar";
import { ArrowLeft } from "lucide-react";

import type { PurchaseView } from "../../_lib/api/purchases";
import { formatEventStart, formatPrice } from "../../_lib/format";
import { useScrolled } from "../../_lib/use-scrolled";
import { AccountCard, EventCard, HoldersCard, PixMethodCard } from "./CheckoutParts";
import { OrderSummary, OrderTime } from "./OrderSummary";
import type { ReviewNotice } from "./useCheckout";

function ReviewNoticeAlert({
  notice,
  ticketTypeName,
}: {
  notice: ReviewNotice;
  ticketTypeName: string;
}) {
  switch (notice) {
    case "sold_out":
      return (
        <Alert tone="danger">
          <AlertTitle>Ingressos esgotados</AlertTitle>
          <AlertDescription>
            Os ingressos de {ticketTypeName} acabaram enquanto você revisava o pedido. Nada foi
            cobrado.
          </AlertDescription>
        </Alert>
      );
    case "total_changed":
      return (
        <Alert tone="warning">
          <AlertTitle>O total mudou</AlertTitle>
          <AlertDescription>
            A cotação do Pix venceu e a taxa foi recalculada. Confira o novo total antes de gerar o
            Pix.
          </AlertDescription>
        </Alert>
      );
    case "connection":
      return (
        <Alert tone="danger">
          <AlertTitle>Sem conexão</AlertTitle>
          <AlertDescription>
            Não conseguimos falar com o Access. Confira a internet e tente de novo; seu pedido
            continua reservado.
          </AlertDescription>
        </Alert>
      );
  }
}

/**
 * Figma: Revisar pedido (145:1592 mobile, 150:2242 desktop) and its toasts (Esgotou 175:2013 /
 * 176:5075, Total mudou 175:4622 / 176:5200, Erro de conexão 175:4714 / 176:5324); with the holders,
 * 724:3998 and 725:4397 (SPEC-019). One service fee line, paid by the buyer (SPEC-014 §8); the total
 * shown is the one the Pix will charge.
 */
export function ReviewView({
  purchase,
  email,
  notice,
  busy,
  onGeneratePix,
  onEditHolder,
  onEvent,
}: {
  purchase: PurchaseView;
  email: string;
  notice: ReviewNotice | null;
  busy: boolean;
  onGeneratePix: () => void;
  /** Back to who uses each ticket, on the one at `index`. */
  onEditHolder: (index: number) => void;
  onEvent: () => void;
}) {
  const scrolled = useScrolled(8);
  const onBack = (): void => onEditHolder(0);
  const total = formatPrice(purchase.totalCents ?? purchase.subtotalCents);
  const fee = formatPrice(purchase.serviceFeeCents ?? 0);
  const line = `${purchase.quantity} × ${purchase.ticketType.name}`;
  const subtotal = formatPrice(purchase.subtotalCents);
  const soldOut = notice === "sold_out";
  const action = soldOut ? onEvent : onGeneratePix;
  const label = (desktop: boolean): string =>
    soldOut
      ? desktop
        ? "Escolher outro ingresso"
        : "Escolher outro"
      : notice === "connection"
        ? "Tentar de novo"
        : "Gerar Pix";

  return (
    <>
      <TopBar
        className="md:hidden"
        type="navigation"
        title="Revisar pedido"
        scrolled={scrolled}
        backLabel="Voltar aos titulares"
        onBack={onBack}
        end={<OrderTime purchase={purchase} />}
      />
      <div className="md:px-4">
        <main className="mx-auto w-full max-w-page-content px-4 pt-4 pb-10 md:px-0 md:pt-5">
          <Button
            className="hidden md:inline-flex"
            variant="secondary"
            size="icon-m"
            aria-label="Voltar aos titulares"
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
          <div className="hidden items-start justify-between gap-4 md:mt-4 md:flex">
            <h1 className="type-heading-h1 text-text-primary">Revisar pedido</h1>
            <OrderTime purchase={purchase} />
          </div>

          <div className="flex flex-col gap-4 md:mt-12 md:flex-row md:items-start md:gap-16">
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {notice === null ? null : (
                <ReviewNoticeAlert notice={notice} ticketTypeName={purchase.ticketType.name} />
              )}

              {/* Phone: Pedido, the event and the values in one card. */}
              <section className="rounded-lg border border-border-subtle bg-bg-surface md:hidden">
                <div className="flex items-center gap-3 p-4">
                  <EventThumbnail />
                  <div className="flex min-w-0 flex-col gap-0-5">
                    <h2 className="truncate type-body-l-strong text-text-primary">
                      {purchase.event.name}
                    </h2>
                    <p className="truncate type-body-s text-text-secondary">
                      {formatEventStart(purchase.event.startsAt)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col border-t border-border-subtle py-2">
                  <div className="flex justify-between px-4 py-1-5">
                    <span className="type-body-m text-text-primary">{line}</span>
                    <span className="type-body-m-strong text-text-primary tabular-nums">
                      {subtotal}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-1-5">
                    <span className="type-body-m text-text-secondary">Taxa de serviço</span>
                    <span className="type-body-m text-text-secondary tabular-nums">{fee}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-border-subtle px-4 py-3">
                  <span className="type-body-l-strong text-text-primary">Total</span>
                  <span className="type-heading-h3 text-text-primary">{total}</span>
                </div>
              </section>

              <div className="hidden md:block">
                <EventCard event={purchase.event} />
              </div>
              <HoldersCard holders={purchase.holders} onEdit={onEditHolder} />
              <AccountCard email={email} quantity={purchase.quantity} />
              <PixMethodCard />
              <p className="type-body-s text-text-tertiary md:hidden">
                Pagamento por Pix. Você recebe o código na próxima tela.
              </p>
            </div>

            <OrderSummary purchase={purchase}>
              <div className="px-6 pt-4">
                <Button
                  className="w-full"
                  variant="inverse"
                  size="l"
                  loading={busy}
                  onClick={action}
                >
                  {label(true)}
                </Button>
              </div>
              <p className="px-6 pt-3 text-center type-body-s text-text-tertiary">
                Você recebe o código Pix na próxima tela e paga no app do seu banco.
              </p>
            </OrderSummary>
          </div>
          {/* Room for the phone's payment bar. */}
          <div className="h-bar md:hidden" />
        </main>
      </div>

      {/* Phone: Barra de pagamento, floating over the page. */}
      <FloatingBar>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="type-body-s text-text-secondary">Total</span>
          <span className="truncate type-heading-h3 text-text-primary">{total}</span>
        </div>
        <Button variant="inverse" loading={busy} onClick={action}>
          {label(false)}
        </Button>
      </FloatingBar>
    </>
  );
}
