"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { Field, FieldError, FieldLabel } from "@access/ui/components/field";
import { HolderTicket } from "@access/ui/components/holder-ticket";
import { Input } from "@access/ui/components/input";
import { SwitchOption } from "@access/ui/components/switch";
import { TopBar } from "@access/ui/components/top-bar";
import { ArrowLeft } from "lucide-react";
import { type ComponentProps, type FormEvent, useEffect, useRef } from "react";

import type { HolderField, PurchaseView } from "../../_lib/api/purchases";
import { fullName } from "../../_lib/holders";
import { useScrolled } from "../../_lib/use-scrolled";
import { OrderSummary, OrderTime } from "./OrderSummary";
import type { ReviewNotice } from "./useCheckout";
import type { HoldersForm } from "./useHolders";
import { useRemaining } from "./useRemaining";

const formId = "holders-form";

const fields: Record<HolderField, { label: string } & ComponentProps<typeof Input>> = {
  firstName: {
    label: "Nome",
    placeholder: "Como no documento",
    autoComplete: "given-name",
    autoCapitalize: "words",
  },
  lastName: {
    label: "Sobrenome",
    placeholder: "Como no documento",
    autoComplete: "family-name",
    autoCapitalize: "words",
  },
  email: {
    label: "E-mail",
    placeholder: "nome@email.com",
    type: "email",
    inputMode: "email",
    autoComplete: "email",
  },
  document: {
    label: "CPF",
    placeholder: "000.000.000-00",
    inputMode: "numeric",
    autoComplete: "off",
  },
};

/** The fields of the open ticket. The browser's suggestions are of this ticket's own section. */
function HolderFields({
  form,
  requiresDocument,
}: {
  form: HoldersForm;
  requiresDocument: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { focus, open, errors } = form;
  const draft = form.drafts[open];

  // The person asked for this ticket, or something in it is wrong: the field comes to them.
  const turn = focus?.turn;
  const target = focus?.target;
  useEffect(() => {
    if (target === undefined) {
      return;
    }
    const inputs = [...(ref.current?.querySelectorAll("input") ?? [])];
    const input =
      target === "first"
        ? (inputs.find((each) => each.value === "") ?? inputs[0])
        : inputs.find((each) => each.name === target);
    input?.focus();
  }, [target, turn, open]);

  if (draft === undefined) {
    return null;
  }
  const field = (name: HolderField) => {
    const { label, autoComplete, ...props } = fields[name];
    const id = `holder-${open}-${name}`;
    const error = errors[name];
    return (
      <Field key={name}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          name={name}
          size="l"
          // The focus never leaves it under the phone's bars.
          className="scroll-mt-20 scroll-mb-24"
          value={draft[name]}
          autoComplete={
            autoComplete === "off" ? "off" : `section-ticket${open + 1} ${autoComplete}`
          }
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : `${id}-error`}
          onChange={(event) => form.change(name, event.target.value)}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
          onBlur={() => form.leave(name)}
          {...props}
        />
        {error === undefined ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
      </Field>
    );
  };
  const pair = "flex flex-col gap-4 md:flex-row";
  return (
    <div ref={ref} className="flex flex-col gap-4">
      {form.mine === null || form.mine === open ? (
        <SwitchOption
          label="Este é meu"
          description="Usa os dados da sua conta"
          checked={form.mine === open}
          onCheckedChange={form.toggleMine}
        />
      ) : null}
      <div className={pair}>
        {field("firstName")}
        {field("lastName")}
      </div>
      <div className={pair}>
        {field("email")}
        {requiresDocument ? field("document") : null}
      </div>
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
