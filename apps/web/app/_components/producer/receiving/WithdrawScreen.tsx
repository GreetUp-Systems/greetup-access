"use client";

import { ActionBar } from "@access/ui/components/action-bar";
import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { Field } from "@access/ui/components/field";
import { PixFill } from "@access/ui/components/fill-icons";
import { Skeleton } from "@access/ui/components/skeleton";
import { StepArch } from "@access/ui/components/step-arch";
import type { StepState } from "@access/ui/components/step";
import { TitleInput } from "@access/ui/components/title-field";
import {
  PixDestination,
  WithdrawalAmount,
  WithdrawalSummary,
  WithdrawalSummaryRow,
} from "@access/ui/components/withdrawal";
import { DESKTOP_QUERY } from "@access/ui/hooks/use-media-query";
import { cn } from "@access/ui/lib/utils";
import { ArrowLeft, Check, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";

import { ApiError } from "../../../_lib/api/client";
import {
  authorizeWithdrawal,
  getWithdrawal,
  savePixAccount,
  submitWithdrawalSignature,
  type Withdrawal,
  type WithdrawalRequest,
} from "../../../_lib/api/withdrawals";
import { formatPrice } from "../../../_lib/format";
import { isValidCpf } from "../../../_lib/producer/cpf";
import { digitsOnly, maskCpf } from "../../../_lib/producer/masks";
import { receivingRoot } from "../../../_lib/producer/receiving-flow";
import {
  amountHint,
  balanceBlock,
  dollars,
  formatSeconds,
  isAmountProblem,
  isMoving,
  type QuoteProblem,
  sceneSteps,
  type SendProblem,
  sendProblem,
  sendProblems,
  trackingHref,
  typedAmount,
  typedCents,
  withdrawalMoment,
  withdrawalScene,
  withdrawHref,
} from "../../../_lib/producer/withdrawal";
import { useSession } from "../../../_lib/session";
import { PageHeader } from "../PageHeader";
import { type Money, useMoney } from "./MoneyProvider";
import { ReceivingHeader, receivingLines } from "./ReceivingFrame";
import { useWithdrawalQuote } from "./useWithdrawalQuote";

/**
 * `/producer/receiving/withdraw` (SPEC-011 §7): the CPF, once; how much; and, after the signature, the Pix on
 * its way, which stays at `?saque=` so that a reload keeps following it.
 */
export function WithdrawScreen() {
  const router = useRouter();
  const tracked = useSearchParams().get("saque");
  const { money, failed } = useMoney();
  const blocked = money !== null && balanceBlock(money.balance) !== null;
  const leaves = tracked === null && (failed || blocked);

  useEffect(() => {
    if (leaves) {
      router.replace(receivingRoot);
    }
  }, [leaves, router]);

  if (tracked !== null) {
    return <Tracking id={tracked} />;
  }
  if (money === null || leaves) {
    return <Skeleton aria-label="Carregando" className="h-column-xl rounded-xl" />;
  }
  return money.balance.pixDocument === null ? <DocumentForm /> : <AmountForm money={money} />;
}

/** The way back, the question and what the phone keeps at the bottom. */
function QuestionPage({
  title,
  help,
  children,
}: {
  title: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 pb-24 md:gap-6 md:pb-0">
      <div aria-hidden className="receiving-light" />
      <header className="flex flex-col items-start gap-2">
        <Button asChild variant="ghost" size="s" className="-ml-3">
          <Link href={receivingRoot}>
            <ArrowLeft aria-hidden />
            Recebimento
          </Link>
        </Button>
        <h1 className="type-heading-h2 text-text-primary md:type-heading-h1">{title}</h1>
        {help === undefined ? null : <p className="type-body-m text-text-tertiary">{help}</p>}
      </header>
      {children}
    </div>
  );
}

const phoneBarClassName = "fixed inset-x-4 bottom-4 z-20 md:hidden";

/** Figma: Primeiro saque · CPF (738:32535, 738:32664): the Pix goes only to the producer's own CPF (W1). */
function DocumentForm() {
  const id = useId();
  const { getToken } = useSession();
  const { setPixDocument } = useMoney();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState<"mismatch" | "failed" | null>(null);
  const complete = digitsOnly(value).length === 11;
  const valid = isValidCpf(value);
  const invalid = (complete && !valid) || refused === "mismatch";

  useEffect(() => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const save = async (): Promise<void> => {
    if (!valid || saving) {
      return;
    }
    setSaving(true);
    setRefused(null);
    try {
      const saved = await savePixAccount(await getToken(), digitsOnly(value));
      setPixDocument(saved.pixDocument);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null;
      setRefused(
        code === "document_mismatch" || code === "invalid_document" ? "mismatch" : "failed",
      );
      setSaving(false);
    }
  };

  const button = (size: "m" | "l", className?: string) => (
    <Button
      type="submit"
      form={id}
      variant="inverse"
      size={size}
      disabled={!valid}
      loading={saving}
      className={className}
    >
      Continuar
    </Button>
  );

  return (
    <QuestionPage title="Confirme seu CPF" help="Só no primeiro saque. É para ele que o Pix vai.">
      {refused === "failed" ? (
        <Alert tone="danger">
          <AlertTitle>Não deu para confirmar seu CPF agora</AlertTitle>
          <AlertDescription>Tente de novo em instantes.</AlertDescription>
        </Alert>
      ) : null}
      <div className="room">
        <div className="flex flex-col gap-4 md:gap-6 beside:flex-row beside:items-start">
          <form
            id={id}
            noValidate
            className="flex flex-col gap-6 rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-8 beside:flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <Field data-invalid={invalid || undefined}>
              <label htmlFor={`${id}-cpf`} className="type-body-m text-text-secondary">
                CPF
              </label>
              <TitleInput
                ref={inputRef}
                id={`${id}-cpf`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                value={value}
                aria-invalid={invalid}
                aria-describedby={`${id}-hint`}
                onChange={(event) => {
                  setValue(maskCpf(event.target.value));
                  setRefused(null);
                }}
              />
              <p
                id={`${id}-hint`}
                role="status"
                className={cn("type-body-m", invalid ? "text-text-danger" : "text-text-secondary")}
              >
                {refused === "mismatch"
                  ? "Este não é o CPF da sua verificação."
                  : invalid
                    ? "CPF inválido. Confira os números."
                    : "O mesmo da sua verificação"}
              </p>
            </Field>
            {button("l", "hidden self-start md:inline-flex")}
          </form>
          <section
            aria-labelledby={`${id}-before`}
            className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-6 beside:w-dashboard-aside beside:shrink-0"
          >
            <h2 id={`${id}-before`} className="type-heading-h4 text-text-primary">
              Antes de continuar
            </h2>
            <p className="type-body-m text-pretty text-text-secondary">
              Seu CPF precisa estar cadastrado como chave Pix no seu banco. Se não estiver, o Pix é
              recusado.
            </p>
            <p className="type-body-m text-pretty text-text-secondary">
              Por segurança, o Access não envia para a conta de outra pessoa.
            </p>
          </section>
        </div>
      </div>
      <ActionBar className={phoneBarClassName}>{button("m")}</ActionBar>
    </QuestionPage>
  );
}

/** The problems that are not of the amount: a notice over it, with the way to ask again. */
const pageProblems: Partial<Record<QuoteProblem, { title: string; text: string }>> = {
  in_progress: {
    title: "Seu último saque ainda está sendo enviado",
    text: "Espere um pouco para fazer outro.",
  },
  paused: {
    title: "Saques pausados",
    text: "A BlindPay pediu mais informações. Veja o pedido no Recebimento.",
  },
  failed: {
    title: "Não deu para calcular o saque",
    text: "A BlindPay não respondeu. Tente de novo em instantes.",
  },
};

/** Figma: Sacar (738:33166, 738:33334): the amount, and beside it what will happen to it. */
function AmountForm({ money }: { money: Money }) {
  const id = useId();
  const router = useRouter();
  const { getToken, signPrepared } = useSession();
  const { reload } = useMoney();
  const { balance } = money;
  const inputRef = useRef<HTMLInputElement>(null);
  const [cents, setCents] = useState(0);
  const [everything, setEverything] = useState(false);
  const [sending, setSending] = useState<Withdrawal | null>(null);
  const [problem, setProblem] = useState<SendProblem | null>(null);

  // More than there is needs no question to BlindPay.
  const tooMuch =
    !everything && balance.receivableCents !== null && cents > balance.receivableCents;
  const request: WithdrawalRequest | null =
    sending !== null || tooMuch
      ? null
      : everything
        ? { all: true }
        : cents === 0
          ? null
          : { receiveCents: cents };
  const { quote, seconds, refresh } = useWithdrawalQuote(request);
  const refusal: QuoteProblem | null = tooMuch
    ? "insufficient_balance"
    : quote.status === "refused"
      ? quote.problem
      : null;
  const confirmed = quote.status === "ready" ? quote.withdrawal : null;
  const shown = confirmed ?? (quote.status === "asking" ? quote.previous : null);

  // "Sacar tudo": the amount is the one BlindPay answered.
  const all = everything ? confirmed : null;
  useEffect(() => {
    if (all !== null) {
      setCents(all.receiveCents);
    }
  }, [all]);

  useEffect(() => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const send = async (withdrawal: Withdrawal): Promise<void> => {
    setProblem(null);
    setSending(withdrawal);
    const stop = (reason: SendProblem): void => {
      setSending(null);
      setProblem(reason);
      refresh();
    };
    let signed: { hash: string; signature: string };
    try {
      signed = await signPrepared(
        async (token) => (await authorizeWithdrawal(token, withdrawal.id)).hashToSign,
      );
    } catch (error) {
      stop(sendProblem(error));
      return;
    }
    try {
      const sent = await submitWithdrawalSignature(await getToken(), withdrawal.id, signed);
      if (sent.status === "not_sent") {
        stop("not_sent");
        return;
      }
    } catch (error) {
      // Refused before BlindPay had it; anything else may have arrived, and is followed.
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        stop(sendProblem(error));
        return;
      }
    }
    void reload();
    router.replace(trackingHref(withdrawal.id));
  };

  if (sending !== null) {
    return <Scene withdrawal={sending} document={balance.pixDocument} />;
  }

  const notice =
    problem !== null ? sendProblems[problem] : refusal === null ? undefined : pageProblems[refusal];
  const confirm = (size: "m" | "l", className: string) => (
    <Button
      type="submit"
      form={id}
      variant="inverse"
      size={size}
      disabled={confirmed === null}
      className={className}
    >
      {shown === null ? "Sacar" : `Sacar ${formatPrice(shown.receiveCents)}`}
    </Button>
  );
  const guarantee =
    seconds === null ? null : (
      <p className="flex items-center justify-center gap-2 type-body-s text-text-secondary tabular-nums">
        <Clock aria-hidden className="size-icon-sm text-icon-secondary" />
        Valor garantido por {formatSeconds(seconds)}
      </p>
    );

  return (
    <QuestionPage title="Sacar por Pix">
      {notice === undefined ? null : (
        <Alert
          tone={problem === "changed" || refusal === "in_progress" ? "warning" : "danger"}
          action={
            refusal === "failed" && problem === null ? (
              <Button variant="ghost" size="s" onClick={refresh}>
                Tentar de novo
              </Button>
            ) : undefined
          }
        >
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.text}</AlertDescription>
        </Alert>
      )}
      <form
        id={id}
        noValidate
        className="room"
        onSubmit={(event) => {
          event.preventDefault();
          if (confirmed !== null) {
            void send(confirmed);
          }
        }}
      >
        <div className="flex flex-col gap-4 md:gap-6 beside:flex-row beside:items-start">
          <WithdrawalAmount
            ref={inputRef}
            id={`${id}-amount`}
            label="Quanto você quer receber?"
            placeholder="0,00"
            value={typedAmount(cents)}
            aria-invalid={isAmountProblem(refusal)}
            hint={amountHint(balance, refusal)}
            onChange={(event) => {
              setEverything(false);
              setProblem(null);
              setCents(typedCents(event.target.value));
            }}
            action={
              <Button
                variant="secondary"
                size="s"
                className="shrink-0"
                onClick={() => {
                  setProblem(null);
                  setEverything(true);
                }}
              >
                Sacar tudo
              </Button>
            }
            destination={
              <PixDestination title="Cai no seu Pix">CPF {balance.pixDocument}</PixDestination>
            }
            className="beside:flex-1"
          />
          <section
            aria-labelledby={`${id}-summary`}
            className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-6 beside:w-dashboard-aside beside:shrink-0"
          >
            <h2 id={`${id}-summary`} className="type-heading-h4 text-text-primary">
              Resumo
            </h2>
            <WithdrawalSummary busy={quote.status === "asking"}>
              <WithdrawalSummaryRow main term="Você recebe">
                {shown === null ? "–" : formatPrice(shown.receiveCents)}
              </WithdrawalSummaryRow>
              <WithdrawalSummaryRow term="Taxa do Pix">
                {shown === null ? "–" : formatPrice(shown.feeCents)}
              </WithdrawalSummaryRow>
              <WithdrawalSummaryRow
                term="Sai do saldo"
                detail={shown === null ? null : dollars(shown.dollarCents)}
              >
                {shown === null ? "–" : formatPrice(shown.receiveCents + shown.feeCents)}
              </WithdrawalSummaryRow>
              {(shown?.rate ?? balance.rate) === null ? null : (
                <WithdrawalSummaryRow term="Cotação">
                  1 dólar = {formatPrice(Math.round((shown?.rate ?? balance.rate ?? 0) * 100))}
                </WithdrawalSummaryRow>
              )}
            </WithdrawalSummary>
            <div className="hidden flex-col gap-3 md:flex">
              {guarantee}
              {confirm("l", "w-full")}
            </div>
          </section>
        </div>
      </form>
      <ActionBar className={phoneBarClassName}>
        <div className="flex flex-col gap-2">
          {guarantee}
          {confirm("m", "w-full")}
        </div>
      </ActionBar>
    </QuestionPage>
  );
}

/** While the producer looks at it: quick at first, for a Pix that takes seconds. */
const FOLLOW_MS = 3_000;

/** The withdrawal of the address, read again until it settles. */
function Tracking({ id }: { id: string }) {
  const router = useRouter();
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const { money, reload } = useMoney();
  const [withdrawal, setWithdrawal] = useState<Withdrawal | null>(null);

  const leave = useCallback(
    (href: string) => {
      void reload();
      router.replace(href);
    },
    [reload, router],
  );

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = async (): Promise<void> => {
      let next: Withdrawal | null = null;
      try {
        next = await getWithdrawal(await tokenRef.current(), id);
      } catch (error) {
        if (!cancelled && error instanceof ApiError && error.status >= 400 && error.status < 500) {
          leave(receivingRoot);
          return;
        }
      }
      if (cancelled) {
        return;
      }
      if (next !== null) {
        setWithdrawal(next);
        if (next.status === "quoted" || next.status === "signing" || next.status === "not_sent") {
          leave(withdrawHref);
          return;
        }
        // The Recebimento says what happened to the money, and what to do.
        if (next.status === "refunded" || next.status === "failed") {
          leave(receivingRoot);
          return;
        }
        if (!isMoving(next)) {
          void reload();
          return;
        }
      }
      timer = setTimeout(() => void read(), FOLLOW_MS);
    };
    void read();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, leave, reload]);

  return <Scene withdrawal={withdrawal} document={money?.balance.pixDocument ?? null} />;
}

/** Figma: Enviando · A caminho · Pix enviado (738:33871, 738:34108, 738:34369), the arch in three pieces. */
function Scene({
  withdrawal,
  document,
}: {
  withdrawal: Withdrawal | null;
  document: string | null;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const status = withdrawal?.status ?? null;
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [status]);

  if (withdrawal === null) {
    return <Skeleton aria-label="Carregando o saque" className="h-column-xl rounded-xl" />;
  }
  const { title, description, steps, canLeave } = withdrawalScene(withdrawal, document);
  const paid = withdrawal.status === "completed";
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div aria-hidden data-tone={paid ? "success" : undefined} className="receiving-light" />
      <div className="md:hidden">
        <PageHeader title="Recebimento" description={receivingLines.money} />
      </div>
      <ReceivingHeader line={receivingLines.money} />
      <section
        aria-live="polite"
        className="hero rounded-xl border border-border-subtle bg-bg-surface"
      >
        <div className="flex flex-col items-center gap-6 p-5 text-center hero-wide:flex-row hero-wide:gap-12 hero-wide:p-10 hero-wide:text-left">
          <StepArch
            aria-label="Andamento do saque"
            states={steps}
            caption="etapas prontas"
            className="w-arch-l hero-wide:w-arch-xl"
          >
            <PixFill className="mb-3 size-10 text-icon-accent" />
          </StepArch>
          <div
            key={title}
            className="flex w-full min-w-0 flex-col items-center gap-5 rise hero-wide:flex-1 hero-wide:items-start"
          >
            <div className="flex flex-col gap-2">
              <h2
                ref={titleRef}
                tabIndex={-1}
                className="type-heading-h3 text-balance text-text-primary outline-none hero-wide:type-heading-h2"
              >
                {title}
              </h2>
              <p className="max-w-question type-body-m text-pretty text-text-secondary hero-wide:type-body-l">
                {description}
              </p>
            </div>
            {paid ? (
              <Receipt withdrawal={withdrawal} document={document} />
            ) : (
              <SceneSteps steps={steps} />
            )}
            {canLeave ? (
              <Button
                asChild
                variant={paid ? "inverse" : "secondary"}
                size="l"
                className="w-full hero-wide:w-auto"
              >
                <Link href={receivingRoot}>Voltar ao recebimento</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

/** The three pieces of the arch, in words. */
function SceneSteps({ steps }: { steps: readonly StepState[] }) {
  return (
    <ol className="flex w-full flex-col gap-3 text-left">
      {sceneSteps.map((step, index) => {
        const state = steps[index] ?? "pending";
        return (
          <li key={step} className="flex items-center gap-3">
            <span
              aria-hidden
              className={cn(
                "flex size-icon-lg shrink-0 items-center justify-center rounded-full [&_svg]:size-icon-sm",
                state === "done"
                  ? "bg-bg-accent text-icon-on-accent"
                  : state === "pending"
                    ? "border-2 border-border-strong"
                    : state === "attention"
                      ? "border-2 border-border-warning"
                      : "border-2 border-border-accent",
              )}
            >
              {state === "done" ? <Check /> : null}
            </span>
            <span
              className={cn(
                "type-body-m",
                state === "pending" ? "text-text-tertiary" : "text-text-primary",
              )}
            >
              {step}
              <span className="sr-only">{state === "done" ? ", feito" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Receipt({ withdrawal, document }: { withdrawal: Withdrawal; document: string | null }) {
  const rows = [
    ...(document === null ? [] : [["Para", `CPF ${document}`] as const]),
    ["Taxa do Pix", formatPrice(withdrawal.feeCents)] as const,
    ["Saiu do saldo", formatPrice(withdrawal.receiveCents + withdrawal.feeCents)] as const,
    ["Quando", withdrawalMoment(withdrawal, new Date())] as const,
  ];
  return (
    <dl className="flex w-full flex-col gap-3 border-t border-border-subtle pt-5 text-left">
      {rows.map(([term, value]) => (
        <div key={term} className="flex justify-between gap-4">
          <dt className="type-body-m text-text-secondary">{term}</dt>
          <dd className="text-right type-body-m-strong text-text-primary tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
