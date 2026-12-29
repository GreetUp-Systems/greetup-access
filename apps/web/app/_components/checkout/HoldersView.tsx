"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { HolderTicket } from "@access/ui/components/holder-ticket";
import { SwitchOption } from "@access/ui/components/switch";
import { TopBar } from "@access/ui/components/top-bar";
import { ArrowLeft } from "lucide-react";
import { type FormEvent, useEffect, useRef } from "react";

import type { PurchaseView } from "../../_lib/api/purchases";
import { fullName } from "../../_lib/holders";
import { useScrolled } from "../../_lib/use-scrolled";
import { HolderInputs } from "../holders/HolderInputs";
import { OrderSummary, OrderTime } from "./OrderSummary";
import type { ReviewNotice } from "./useCheckout";
import type { HoldersForm } from "./useHolders";
import { useRemaining } from "./useRemaining";

const formId = "holders-form";

/** The fields of the open ticket, and whose it is. */
function HolderFields({
  form,
  requiresDocument,
}: {
  form: HoldersForm;
  requiresDocument: boolean;
}) {
  const { focus, open, errors } = form;
  const draft = form.drafts[open];
  if (draft === undefined) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      {form.mine === null || form.mine === open ? (
        <SwitchOption
          label="Este é meu"
          description="Usa os dados da sua conta"
          checked={form.mine === open}
          onCheckedChange={form.toggleMine}
        />
      ) : null}
      <HolderInputs
        name={`ticket${open + 1}`}
        draft={draft}
        errors={errors}
        requiresDocument={requiresDocument}
        focus={focus}
        onChange={form.change}
        onLeave={form.leave}
      />
    </div>
  );
}

function HoldersNotice({
  purchase,
  notice,
}: {
  purchase: PurchaseView;
  notice: ReviewNotice | null;
}) {
  const over = useRemaining(purchase.reservedUntil) === 0;
  if (notice === "sold_out") {
    return (
      <Alert tone="danger">
        <AlertTitle>Ingressos esgotados</AlertTitle>
        <AlertDescription>
          Os ingressos de {purchase.ticketType.name} acabaram depois que a sua reserva venceu. Nada
          foi cobrado.
        </AlertDescription>
      </Alert>
    );
  }
  if (notice === "connection") {
    return (
      <Alert tone="danger">
        <AlertTitle>Sem conexão</AlertTitle>
        <AlertDescription>
          Não conseguimos falar com o Access. Confira a internet e tente de novo; o que você
          preencheu continua aqui.
        </AlertDescription>
      </Alert>
    );
  }
  return over ? (
    <Alert tone="warning">
      <AlertTitle>O tempo da reserva acabou</AlertTitle>
      <AlertDescription>
        Pode continuar: seguramos seus ingressos de novo quando você revisar o pedido, se ainda
        houver.
      </AlertDescription>
    </Alert>
  ) : null;
}

/**
 * Figma: Titulares (724:3346 mobile, 725:3899 desktop). Who uses each ticket, before the review
 * (SPEC-019 T1): one ticket open at a time, the name appearing on it as it is typed.
 */
export function HoldersView({
  purchase,
  form,
  notice,
  busy,
  onNext,
  onBack,
}: {
  purchase: PurchaseView;
  form: HoldersForm;
  notice: ReviewNotice | null;
  busy: boolean;
  onNext: () => void;
  onBack: () => void;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const scrolled = useScrolled(8);
  const { open } = form;
  const opened = form.focus !== null;
  useEffect(() => {
    if (opened) {
      listRef.current?.children[open]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [open, opened]);

  const soldOut = notice === "sold_out";
  const label = soldOut
    ? "Escolher outro ingresso"
    : notice === "connection"
      ? "Tentar de novo"
      : form.last
        ? "Revisar pedido"
        : "Próximo ingresso";
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (soldOut) {
      onBack();
    } else {
      onNext();
    }
  };
  const action = (className: string) => (
    <Button
      type="submit"
      form={formId}
      variant="inverse"
      size="l"
      className={className}
      loading={busy}
    >
      {label}
    </Button>
  );
  const single = purchase.quantity === 1;

  return (
    <>
      <TopBar
        className="md:hidden"
        type="navigation"
        title="Quem vai usar"
        scrolled={scrolled}
        backLabel="Voltar ao evento"
        onBack={onBack}
        end={<OrderTime purchase={purchase} />}
      />
      <div className="md:px-4">
        <main className="mx-auto w-full max-w-page-content px-4 pt-2 pb-6 md:px-0 md:pt-5 md:pb-10">
          <Button
            className="hidden md:inline-flex"
            variant="secondary"
            size="icon-m"
            aria-label="Voltar ao evento"
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
          <div className="flex items-start justify-between gap-4 md:mt-4">
            <div className="flex flex-col gap-2">
              <h1 className="type-heading-h2 text-balance text-text-primary md:type-heading-h1">
                {single ? "Quem vai usar o ingresso?" : "Quem vai usar cada ingresso?"}
              </h1>
              <p className="type-body-m text-text-secondary">
                O nome aparece na entrada, para conferir com o documento. Dá para trocar depois, sem
                custo.
              </p>
              <p className="type-body-m text-text-secondary">
                O organizador recebe esses dados para a entrada e para avisos sobre o evento.
              </p>
            </div>
            <span className="hidden md:block">
              <OrderTime purchase={purchase} />
            </span>
          </div>

          <div className="mt-5 flex flex-col gap-4 md:mt-8 md:flex-row md:items-start md:gap-16">
            <form
              id={formId}
              noValidate
              onSubmit={submit}
              className="flex min-w-0 flex-1 flex-col gap-4"
            >
              <HoldersNotice purchase={purchase} notice={notice} />
              <ul ref={listRef} className="flex flex-col gap-3">
                {form.drafts.map((draft, index) => {
                  const isOpen = index === open;
                  const ready = !isOpen && form.ready(index);
                  const name = fullName(draft);
                  const number = index + 1;
                  return (
                    <li key={index} className="scroll-m-20">
                      <HolderTicket
                        role="group"
                        aria-label={`Ingresso ${number}`}
                        state={isOpen ? "open" : ready ? "ready" : "empty"}
                        number={number}
                        name={
                          name === "" ? (isOpen ? "Nome de quem vai" : `Ingresso ${number}`) : name
                        }
                        named={name !== ""}
                        detail={ready ? draft.email.trim() : purchase.ticketType.name}
                        openLabel={
                          ready
                            ? `Editar o ingresso ${number}, ${name}`
                            : `Preencher o ingresso ${number}`
                        }
                        onOpen={() => form.openAt(index)}
                      >
                        <HolderFields
                          form={form}
                          requiresDocument={purchase.requiresHolderDocument}
                        />
                        {action("mt-4 hidden w-full md:flex")}
                      </HolderTicket>
                    </li>
                  );
                })}
              </ul>
            </form>
            <OrderSummary purchase={purchase} withEvent />
          </div>
        </main>
      </div>
      {/* Phone: the action stays in reach while the list goes under it. */}
      <div className="sticky bottom-0 z-10 bg-linear-to-t from-bg-canvas from-68% to-glass-clear px-4 pt-6 pb-6 md:hidden">
        {action("w-full")}
      </div>
    </>
  );
}
