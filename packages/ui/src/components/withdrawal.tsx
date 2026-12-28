import { Check, Clock, TriangleAlert, Undo2 } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { PixFill } from "@access/ui/components/fill-icons";
import { cn } from "@access/ui/lib/utils";

const cardClassName =
  "flex flex-col gap-6 rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-8";

/** "926,91" as the whole part and its cents. */
function splitAmount(amount: string): [string, string] {
  const comma = amount.lastIndexOf(",");
  return comma === -1 ? [amount, ""] : [amount.slice(0, comma), amount.slice(comma)];
}

/**
 * The big amount of the Saldo (734:122): the currency and the cents small, on the top of the number.
 * Read by a screen reader as one text.
 */
function BigAmount({
  currency = "R$",
  amount,
  className,
  ...props
}: Omit<ComponentProps<"p">, "children"> & { currency?: string; amount: string }) {
  const [whole, cents] = splitAmount(amount);
  const smallClassName = "mt-1 type-heading-h3 md:type-heading-h2";
  return (
    <p data-slot="big-amount" className={cn("flex items-start gap-2", className)} {...props}>
      <span className="sr-only">{`${currency} ${amount}`}</span>
      <span aria-hidden className={cn(smallClassName, "text-text-secondary")}>
        {currency}
      </span>
      <span aria-hidden className="flex items-start text-text-primary tabular-nums">
        <span className="type-display-l md:type-display-xl">{whole}</span>
        <span className={smallClassName}>{cents}</span>
      </span>
    </p>
  );
}

/** Where the Pix goes, beside its mark: the title and the CPF, or what is missing to withdraw. */
function PixDestination({
  title,
  children,
  className,
  ...props
}: Omit<ComponentProps<"div">, "title"> & { title: ReactNode }) {
  return (
    <div
      data-slot="pix-destination"
      className={cn("flex items-center gap-3", className)}
      {...props}
    >
      <PixFill className="size-icon-lg shrink-0 text-icon-accent" />
      <div className="min-w-0">
        <p className="type-body-m-strong text-text-primary">{title}</p>
        <p className="type-body-m text-pretty text-text-secondary">{children}</p>
      </div>
    </div>
  );
}

/** Figma: Saldo (734:122): what the producer has to withdraw, and the way out by Pix. */
function BalanceCard({
  label,
  detail,
  destination,
  action,
  className,
  children,
  ...props
}: ComponentProps<"section"> & {
  label: ReactNode;
  /** Under the amount: the same money in digital dollars. */
  detail: ReactNode;
  destination: ReactNode;
  action: ReactNode;
}) {
  return (
    <section data-slot="balance-card" className={cn(cardClassName, className)} {...props}>
      <div className="flex flex-col gap-1">
        <h2 className="type-body-m text-text-secondary">{label}</h2>
        {children}
        <div className="type-body-m text-text-secondary">{detail}</div>
      </div>
      <div className="flex flex-col-reverse gap-4 border-t border-border-subtle pt-6 md:flex-row md:items-center md:gap-6">
        {action}
        {destination}
      </div>
    </section>
  );
}

type WithdrawalState = "paid" | "sending" | "in_review" | "returned" | "unfinished";

const states = {
  paid: { Icon: Check, label: "Pago", tile: "bg-bg-success-subtle text-icon-success" },
  sending: { Icon: Clock, label: "Enviando", tile: "bg-bg-subtle text-icon-secondary" },
  in_review: { Icon: Clock, label: "Em análise", tile: "bg-bg-warning-subtle text-icon-warning" },
  returned: { Icon: Undo2, label: "Devolvido", tile: "bg-bg-danger-subtle text-icon-danger" },
  unfinished: {
    Icon: TriangleAlert,
    label: "Não concluído",
    tile: "bg-bg-danger-subtle text-icon-danger",
  },
} as const satisfies Record<WithdrawalState, unknown>;

/**
 * Figma: Saque na lista (734:178), Estado = Pago · Enviando · Em análise · Devolvido · Não concluído.
 * What came back has its amount struck through.
 */
function WithdrawalRow({
  state,
  date,
  amount,
  className,
  ...props
}: Omit<ComponentProps<"li">, "children"> & {
  state: WithdrawalState;
  date: ReactNode;
  amount: ReactNode;
}) {
  const { Icon, label, tile } = states[state];
  return (
    <li
      data-slot="withdrawal-row"
      data-state={state}
      className={cn(
        "flex items-center gap-3 border-border-subtle px-1 py-3 not-first:border-t",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-icon-md",
          tile,
        )}
      >
        <Icon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-body-m-strong text-text-primary">Saque por Pix</span>
        <span className="type-body-s text-text-secondary">{date}</span>
      </span>
      <span className="flex flex-col items-end">
        <span
          className={cn(
            "type-body-m-strong tabular-nums",
            state === "returned" ? "text-text-secondary line-through" : "text-text-primary",
          )}
        >
          {amount}
        </span>
        <span className="type-body-s text-text-secondary">{label}</span>
      </span>
    </li>
  );
}

/**
 * Figma: Valor do saque (736:174), Estado = Vazio · Preenchido · Erro: how much the producer wants to
 * receive, typed in the size it will be read. The limit under it turns into the error.
 */
function WithdrawalAmount({
  label,
  hint,
  action,
  destination,
  className,
  id,
  "aria-invalid": invalid,
  ...props
}: Omit<ComponentProps<"input">, "size"> & {
  id: string;
  label: ReactNode;
  hint: ReactNode;
  /** "Sacar tudo". */
  action: ReactNode;
  destination: ReactNode;
}) {
  return (
    <section data-slot="withdrawal-amount" className={cn(cardClassName, className)}>
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="type-body-m text-text-secondary">
          {label}
        </label>
        <div
          data-invalid={invalid === true || invalid === "true" || undefined}
          className="flex items-start gap-2 border-b-2 border-border-strong pb-3 focus-within:border-border-accent data-invalid:border-border-danger"
        >
          <span aria-hidden className="mt-1 type-heading-h3 text-text-secondary md:type-heading-h2">
            R$
          </span>
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={invalid}
            aria-describedby={`${id}-hint`}
            className="w-full min-w-0 bg-transparent type-display-l text-text-primary tabular-nums caret-border-accent outline-none placeholder:text-text-tertiary md:type-display-xl"
            {...props}
          />
        </div>
        <div className="flex items-center justify-between gap-3 pt-2">
          <p
            id={`${id}-hint`}
            role="status"
            className={cn(
              "type-body-m text-pretty",
              invalid === true || invalid === "true" ? "text-text-danger" : "text-text-secondary",
            )}
          >
            {hint}
          </p>
          {action}
        </div>
      </div>
      <div className="border-t border-border-subtle pt-6">{destination}</div>
    </section>
  );
}

/** Figma: Resumo do saque (736:175). Its rows wait, dimmed, while the amount is quoted. */
function WithdrawalSummary({
  busy = false,
  className,
  children,
  ...props
}: ComponentProps<"dl"> & { busy?: boolean }) {
  return (
    <dl
      data-slot="withdrawal-summary"
      aria-busy={busy}
      className={cn(
        "flex flex-col gap-4 transition-opacity duration-(--duration-troca) aria-busy:opacity-50 motion-reduce:transition-none",
        className,
      )}
      {...props}
    >
      {children}
    </dl>
  );
}

function WithdrawalSummaryRow({
  term,
  detail,
  main = false,
  children,
}: {
  term: ReactNode;
  /** Under the value, in Body/S. */
  detail?: ReactNode;
  /** "Você recebe": what the summary is about. */
  main?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex justify-between gap-4",
        main ? "items-center border-b border-border-subtle pb-4" : "items-start",
      )}
    >
      <dt
        className={
          main ? "type-body-m-strong text-text-primary" : "type-body-m text-text-secondary"
        }
      >
        {term}
      </dt>
      <dd className="flex min-w-0 flex-col items-end text-right tabular-nums">
        <span className={cn("text-text-primary", main ? "type-heading-h3" : "type-body-m-strong")}>
          {children}
        </span>
        {detail === undefined || detail === null ? null : (
          <span className="type-body-s text-text-secondary">{detail}</span>
        )}
      </dd>
    </div>
  );
}

export {
  BalanceCard,
  BigAmount,
  PixDestination,
  WithdrawalAmount,
  WithdrawalRow,
  type WithdrawalState,
  WithdrawalSummary,
  WithdrawalSummaryRow,
};
