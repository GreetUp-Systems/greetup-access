import { Button } from "@access/ui/components/button";
import { EventArt } from "@access/ui/components/event-preview";
import { Plus, ShieldCheck, User, Wallet } from "lucide-react";
import Link from "next/link";

import { categoryIcons } from "../../../_lib/event-categories";
import { eventHref, newEventHref } from "../../../_lib/producer/event-flow";
import { groupEvents } from "../../../_lib/producer/events";
import { useProducer } from "../ProducerContext";

const cardClassName = "hero rounded-xl border border-border-subtle bg-bg-surface";

/**
 * Figma: Enquanto isso, under a verification that BlindPay is reading (SPEC-015 F3): the producer's
 * nearest draft to go on with, or the way to start one.
 */
export function Meanwhile() {
  const { events } = useProducer();
  const draft = groupEvents(events, new Date()).drafts[0];
  const Icon =
    draft === undefined || draft.category === null ? null : categoryIcons[draft.category];
  return (
    <section aria-label="Enquanto isso" className={cardClassName}>
      <div className="flex flex-col gap-4 p-4 hero-wide:flex-row hero-wide:items-center hero-wide:gap-5 hero-wide:pr-5">
        <div className="flex min-w-0 flex-1 items-center gap-4 hero-wide:gap-5">
          <EventArt
            src={draft?.coverUrl ?? null}
            icon={Icon === null ? null : <Icon />}
            className="w-24 shrink-0 rounded-md hero-wide:w-column-m hero-wide:rounded-lg"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="type-body-s text-text-secondary">Enquanto isso, monte seu evento</p>
            <h2 className="type-heading-h4 wrap-anywhere text-text-primary">
              {draft?.name ?? "Comece pelo rascunho"}
            </h2>
            <p className="type-body-m text-text-secondary">
              Publicar fica liberado com a verificação aprovada.
            </p>
          </div>
        </div>
        <Button asChild variant="secondary" className="shrink-0">
          {draft === undefined ? (
            <Link href={newEventHref}>
              <Plus aria-hidden />
              Criar evento
            </Link>
          ) : (
            <Link href={eventHref(draft.id)}>Abrir rascunho</Link>
          )}
        </Button>
      </div>
    </section>
  );
}

const stops = [
  {
    Icon: User,
    title: "Quem compra paga por Pix",
    detail: "O preço do ingresso mais a taxa de serviço.",
  },
  {
    Icon: ShieldCheck,
    title: "A BlindPay processa",
    detail: "É ela que recebe o Pix, não o Access.",
  },
  {
    Icon: Wallet,
    title: "Cai na sua conta",
    detail: "Direto na sua conta de recebimento.",
  },
] as const;

/**
 * Figma: Como o dinheiro chega, once the producer can sell (SPEC-015 F4, F5): from who buys to the
 * receiving account, and BlindPay's limit for an individual (R15).
 */
export function MoneyWay() {
  return (
    <section aria-labelledby="money-way-title" className={cardClassName}>
      <div className="flex flex-col gap-5 p-5 hero-wide:p-6">
        <h2 id="money-way-title" className="type-heading-h4 text-text-primary">
          Como o dinheiro chega
        </h2>
        <ol className="flex flex-col hero-wide:grid hero-wide:grid-cols-3">
          {stops.map(({ Icon, title, detail }, index) => (
            <li
              key={title}
              className="money-stop flex gap-4 pb-6 last:pb-0 hero-wide:flex-col hero-wide:gap-3 hero-wide:pr-5 hero-wide:pb-0"
            >
              <span
                aria-hidden
                className={
                  index === stops.length - 1
                    ? "flex size-control-md shrink-0 items-center justify-center rounded-full bg-bg-accent text-icon-on-accent [&_svg]:size-icon-md"
                    : "flex size-control-md shrink-0 items-center justify-center rounded-full bg-bg-subtle text-icon-primary [&_svg]:size-icon-md"
                }
              >
                <Icon />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="type-body-l-strong text-text-primary">{title}</span>
                <span className="type-body-m text-text-secondary">{detail}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="flex justify-between gap-4 border-t border-border-subtle pt-4 type-body-m">
          <span className="text-text-secondary">Limite de pessoa física</span>
          <span className="text-right type-body-m-strong text-text-primary">
            Até US$ 10 mil por mês
          </span>
        </p>
      </div>
    </section>
  );
}
