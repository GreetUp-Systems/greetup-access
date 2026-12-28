"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { useWaiting } from "@access/ui/hooks/use-waiting";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { getOpenRfi, type OpenRfi } from "../../_lib/api/onboarding";
import type { ProducerProfile, RecentSale, SalesPeriod } from "../../_lib/api/producer";
import {
  formatDayMonth,
  formatShortDate,
  formatShortDayMonth,
  formatShortPrice,
  formatWeekdayDate,
} from "../../_lib/format";
import {
  dashboardNotice,
  dashboardView,
  firstSale,
  otherEvents,
  type SaleArrival,
  setupSteps,
  soldToday,
} from "../../_lib/producer/dashboard";
import { receivingEvent } from "../../_lib/producer/entry";
import { groupEvents, nextEvent } from "../../_lib/producer/events";
import type { ChartMetric } from "../../_lib/producer/sales-chart";
import { readAcceptedTerms } from "../../_lib/producer/terms";
import { useSession } from "../../_lib/session";
import { LoadFailed } from "../LoadFailed";
import { OtherEventsCard, RecentSalesCard } from "./DashboardLists";
import { CreateEventCard, DraftCard, NextEventCard, OpenDoorCard } from "./EventHighlight";
import { CreateEventButton } from "./EventsCard";
import { FirstSaleInvitation } from "./FirstSaleInvitation";
import { PageHeader } from "./PageHeader";
import { useProducer } from "./ProducerContext";
import { SalesOverview } from "./SalesOverview";
import { SetupCard } from "./SetupCard";
import { useLiveSales } from "./useLiveSales";

/** The open request for information, for its deadline; without it, the texts go without one. */
function useOpenRfi(enabled: boolean): OpenRfi | null {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [rfi, setRfi] = useState<OpenRfi | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const open = await getOpenRfi(await tokenRef.current());
        if (!cancelled) {
          setRfi(open);
        }
      } catch {
        // Without the request, the notice and the step go without the deadline.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return rfi;
}

/** "Tudo pronto para vender" on the first visit after the approval, remembered in the browser. */
function useReadyNotice(producer: ProducerProfile): [boolean, () => void] {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (producer.onboardingStatus !== "ready") {
      return;
    }
    const key = `access-ready-notice:${producer.id}`;
    try {
      if (window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, "1");
        setVisible(true);
      }
    } catch {
      // Without the browser's storage there is no way to tell the first visit: no notice.
    }
  }, [producer.id, producer.onboardingStatus]);
  return [visible, () => setVisible(false)];
}

function RespondLink() {
  return (
    <Button asChild variant="ghost" size="s">
      <Link href="/producer/receiving">Responder agora</Link>
    </Button>
  );
}

/** Figma: the round "+" beside the avatar, on the phone (291:2431). */
function CreateEventIcon() {
  return (
    <Button asChild variant="inverse" size="icon-m" className="md:hidden">
      <Link href="/producer/events/new" aria-label="Criar evento">
        <Plus aria-hidden />
      </Link>
    </Button>
  );
}

/** What a screen reader hears when a sale arrives (SPEC-015 L4), without who bought (RN-010). */
function arrivalText(arrival: SaleArrival | null, recent: readonly RecentSale[] | null): string {
  if (arrival === null) {
    return "";
  }
  const newest = arrival.keys.size === 1 ? recent?.[0] : undefined;
  return newest === undefined
    ? `Novas vendas: ${formatShortPrice(arrival.salesCents)}`
    : `Nova venda: ${newest.quantity} × ${newest.ticketTypeName}, ${formatShortPrice(newest.subtotalCents)}`;
}

/**
 * Figma: Painel (284:1571, 291:2431) and its states: Ingressos (407:2745), Configuração pendente
 * (298:3589), Primeiro evento (299:3865), Sem vendas ainda (650:12559), Vendas pausadas (297:2973)
 * and Pedido de informações (297:3517). SPEC-015 §6 and 15F.
 */
export function DashboardScreen() {
  const { producer, events, reloadEvents, account } = useProducer();
  const [period, setPeriod] = useState<SalesPeriod>("30d");
  const [metric, setMetric] = useState<ChartMetric>("sales");
  const [, setMinute] = useState(0);

  useEffect(() => {
    void reloadEvents();
  }, [reloadEvents]);
  // "há 5 min" moves on while the Painel is open.
  useEffect(() => {
    const timer = setInterval(() => setMinute((minute) => minute + 1), 60_000);
    return () => clearInterval(timer);
  }, []);
  const now = new Date();

  const view = dashboardView(producer, events);
  const notice = dashboardNotice(producer, events);
  const { status: kyc, hasOpenRfi } = producer.compliance;
  const sales = useLiveSales({ period, enabled: view === "dashboard", onRead: reloadEvents });
  // Another period's numbers stay only while the new ones are about to come.
  const late = useWaiting(sales.summary !== null && sales.summary.period !== period);
  const summary = late ? null : sales.summary;
  const rfi = useOpenRfi(kyc === "compliance_request" || (kyc === "approved_rfi" && hasOpenRfi));
  const [readyNotice, dismissReadyNotice] = useReadyNotice(producer);
  const deadline = rfi?.expiresAt ?? null;

  // On its day, the event receiving people comes before the next one (SPEC-009 §9).
  const receiving = receivingEvent(events, now);
  const next = nextEvent(events, now);
  const draft = groupEvents(events, now).drafts[0] ?? null;
  const shown = view === "setup" ? draft : (receiving ?? next ?? draft);
  const others = otherEvents(events, shown, now);
  const invitation = sales.recent === null ? null : firstSale(events, sales.recent, now);
  const today = view === "setup" ? 0 : soldToday(summary);
  const tickets = today === 1 ? "1 ingresso" : `${today} ingressos`;

  const otherEventsCard =
    others.events.length === 0 ? null : (
      <OtherEventsCard title={others.title} events={others.events} />
    );

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <PageHeader
        title={`Olá, ${producer.displayName}`}
        description={
          formatWeekdayDate(now.toISOString()) +
          (today === 0 ? "" : ` · ${tickets} ${today === 1 ? "vendido" : "vendidos"} hoje`)
        }
        mobileDescription={
          formatShortDate(now.toISOString()) + (today === 0 ? "" : ` · ${tickets} hoje`)
        }
        mobileAction={<CreateEventIcon />}
        actions={<CreateEventButton size="m" />}
      />
      <p role="status" className="sr-only">
        {arrivalText(sales.arrival, sales.recent)}
      </p>

      {notice === "paused" ? (
        <Alert tone="danger" action={<RespondLink />}>
          <AlertTitle>Vendas pausadas</AlertTitle>
          <AlertDescription>
            A BlindPay pediu informações sobre seu cadastro. Até você responder, ninguém consegue
            comprar ingressos dos seus eventos.
          </AlertDescription>
        </Alert>
      ) : notice === "rfi" ? (
        <Alert tone="warning" action={<RespondLink />}>
          <AlertTitle>A BlindPay pediu informações</AlertTitle>
          <AlertDescription>
            {deadline === null ? "" : `Responda até ${formatDayMonth(deadline)}. `}As vendas
            continuam enquanto isso.
          </AlertDescription>
        </Alert>
      ) : readyNotice ? (
        <Alert tone="success" onClose={dismissReadyNotice}>
          <AlertTitle>Tudo pronto para vender</AlertTitle>
          <AlertDescription>
            Sua conta de recebimento está ativa e a verificação foi aprovada.
          </AlertDescription>
        </Alert>
      ) : null}

      {view === "setup" ? (
        <>
          <div className="dashboard-row items-start">
            <SetupCard
              steps={setupSteps(producer, {
                termsAccepted: readAcceptedTerms(producer.id) !== null,
                rfiDeadline: deadline === null ? null : formatShortDayMonth(deadline),
                accountStopped: account.stopped,
              })}
            />
            {draft === null ? (
              <CreateEventCard
                title="Monte seu primeiro evento"
                description="O rascunho fica salvo. Quando a verificação for aprovada, é só publicar."
              />
            ) : (
              <DraftCard
                event={draft}
                notice="Fica salvo. Quando a verificação for aprovada, é só publicar."
              />
            )}
          </div>
          {otherEventsCard}
        </>
      ) : sales.failed ? (
        <LoadFailed onRetry={sales.retry} />
      ) : (
        <>
          <div className="dashboard-row">
            <SalesOverview
              summary={summary}
              period={period}
              onPeriodChange={setPeriod}
              metric={metric}
              onMetricChange={setMetric}
              arrival={sales.arrival}
              invitation={
                invitation === null ? null : <FirstSaleInvitation kind={invitation} event={next} />
              }
            />
            {receiving !== null ? (
              <OpenDoorCard key={receiving.id} event={receiving} now={now} />
            ) : next !== null ? (
              <NextEventCard event={next} now={now} paused={notice === "paused"} />
            ) : draft !== null ? (
              <DraftCard event={draft} />
            ) : sales.recent === null || invitation !== null ? null : (
              <CreateEventCard
                title="Crie o próximo evento"
                description="Data, local, tipos de ingresso e preço. Quando você publicar, as vendas aparecem aqui."
              />
            )}
          </div>
          {next === null && invitation !== null ? (
            otherEventsCard
          ) : (
            <div className="dashboard-row">
              {otherEventsCard}
              <RecentSalesCard
                sales={sales.recent}
                events={events}
                arrived={sales.arrival?.keys ?? null}
                now={now}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
