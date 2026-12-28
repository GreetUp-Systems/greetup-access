"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { Button } from "@access/ui/components/button";
import { Skeleton } from "@access/ui/components/skeleton";
import {
  BalanceCard,
  BigAmount,
  PixDestination,
  WithdrawalRow,
} from "@access/ui/components/withdrawal";
import Link from "next/link";
import type { ReactNode } from "react";

import type { Balance, Withdrawal } from "../../../_lib/api/withdrawals";
import { useCopy } from "../../../_lib/copy";
import { formatAmount, formatPrice } from "../../../_lib/format";
import {
  balanceBlock,
  dollars,
  minimumText,
  rowState,
  withdrawalMoment,
  withdrawalNotice,
  withdrawHref,
} from "../../../_lib/producer/withdrawal";
import { useCountUp } from "../../../_lib/use-count-up";
import { type Money, useMoney } from "./MoneyProvider";

const cardClassName = "rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-6";

/** Figma: Saldo (734:122), as the balance is: ready to withdraw, empty, below the minimum, paused. */
function BalanceSummary({ balance, first }: { balance: Balance; first: boolean }) {
  const block = balanceBlock(balance);
  const inReais = balance.estimatedCents !== null;
  const shown = useCountUp(balance.estimatedCents ?? balance.dollarCents);
  const detail =
    block === "empty"
      ? `O dinheiro da ${first ? "primeira" : "próxima"} venda aparece aqui.`
      : inReais
        ? dollars(balance.dollarCents)
        : "Em reais assim que a cotação voltar.";
  return (
    <BalanceCard
      aria-label="Saldo"
      label="Disponível para sacar"
      detail={detail}
      action={
        block === null ? (
          <Button asChild variant="inverse" size="l" className="w-full md:w-auto">
            <Link href={withdrawHref}>Sacar por Pix</Link>
          </Button>
        ) : (
          <Button variant="inverse" size="l" disabled className="w-full md:w-auto">
            Sacar por Pix
          </Button>
        )
      }
      destination={
        block === "below_minimum" ? (
          <PixDestination title="Falta pouco">
            O saque mínimo é de {minimumText(balance)}
          </PixDestination>
        ) : (
          <PixDestination title="Cai no seu Pix">
            {balance.pixDocument === null
              ? "Você confirma o CPF no primeiro saque"
              : `CPF ${balance.pixDocument}`}
          </PixDestination>
        )
      }
    >
      <BigAmount currency={inReais ? "R$" : "US$"} amount={formatAmount(shown)} />
    </BalanceCard>
  );
}

function WithdrawalsCard({ withdrawals }: { withdrawals: readonly Withdrawal[] }) {
  const now = new Date();
  return (
    <section aria-labelledby="withdrawals-title" className={`flex flex-col gap-2 ${cardClassName}`}>
      <h2 id="withdrawals-title" className="type-heading-h4 text-text-primary">
        Saques
      </h2>
      {withdrawals.length === 0 ? (
        <p className="type-body-m text-pretty text-text-secondary">
          Você ainda não sacou. Quando sacar, o andamento de cada Pix fica aqui.
        </p>
      ) : (
        <ul>
          {withdrawals.map((withdrawal) => (
            <WithdrawalRow
              key={withdrawal.id}
              state={rowState(withdrawal.status)}
              date={withdrawalMoment(withdrawal, now)}
              amount={formatPrice(withdrawal.receiveCents)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Figma: Dólar digital (734:179): why the value in reais moves until the withdrawal. */
export function DigitalDollar({ rate }: { rate: number | null }) {
  const rows = [
    ...(rate === null ? [] : [["1 dólar hoje", formatPrice(Math.round(rate * 100))] as const]),
    ["Limite por mês", "US$ 10 mil"] as const,
  ];
  return (
    <section aria-labelledby="dollar-title" className={`flex flex-col gap-4 ${cardClassName}`}>
      <div className="flex flex-col gap-2">
        <h2 id="dollar-title" className="type-heading-h4 text-pretty text-text-primary">
          Seu dinheiro fica em dólar digital
        </h2>
        <p className="type-body-m text-pretty text-text-secondary">
          Cada venda cai na sua conta em dólar digital, no mesmo momento do Pix. Em reais, o valor
          acompanha a cotação até você sacar.
        </p>
      </div>
      <dl className="flex flex-col gap-4 border-t border-border-subtle pt-4">
        {rows.map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4">
            <dt className="type-body-m text-text-secondary">{term}</dt>
            <dd className="type-body-m-strong text-text-primary tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The bank refused the Pix (737:32095), or BlindPay kept the money (737:32476). */
function WithdrawalNotice({ withdrawal }: { withdrawal: Withdrawal }) {
  const { state, copy } = useCopy();
  const amount = formatPrice(withdrawal.receiveCents);
  if (withdrawal.status === "refunded") {
    return (
      <Alert
        tone="danger"
        action={
          <Button asChild variant="ghost" size="s">
            <Link href={withdrawHref}>Sacar de novo</Link>
          </Button>
        }
      >
        <AlertTitle>O banco não aceitou seu Pix de {amount}</AlertTitle>
        <AlertDescription>
          A BlindPay devolveu o valor. Confira se o seu CPF está cadastrado como chave Pix e tente
          de novo.
        </AlertDescription>
      </Alert>
    );
  }
  const { payoutCode } = withdrawal;
  return (
    <Alert
      tone="danger"
      action={
        payoutCode === null ? undefined : (
          <Button variant="ghost" size="s" onClick={() => copy(payoutCode)}>
            {state === "copied"
              ? "Código copiado"
              : state === "failed"
                ? "Não deu para copiar"
                : "Copiar código"}
          </Button>
        )
      }
    >
      <AlertTitle>Seu saque de {amount} não foi concluído</AlertTitle>
      <AlertDescription className="wrap-anywhere">
        O valor está com a BlindPay e não volta sozinho.
        {payoutCode === null ? null : ` Guarde o código do saque: ${payoutCode}.`}
      </AlertDescription>
    </Alert>
  );
}

/** The columns of the balance: the money and its withdrawals, the digital dollar beside them. */
function Columns({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="room">
      <div className="flex flex-col gap-4 md:gap-6 beside:flex-row beside:items-start">
        <div className="flex min-w-0 flex-col gap-4 md:gap-6 beside:flex-1">{children}</div>
        <div className="beside:w-dashboard-aside beside:shrink-0">{aside}</div>
      </div>
    </div>
  );
}

/** What asks for attention first: the money of a withdrawal, over the request of BlindPay. */
export function moneyTone(money: Money | null): "danger" | null {
  return money !== null && withdrawalNotice(money.withdrawals, new Date()) !== null
    ? "danger"
    : null;
}

/**
 * Figma: Saldo e saque (737:30866, 737:30867; SPEC-011 §7), the Recebimento once the producer can sell:
 * the balance read from the network, the withdrawals and why it is in digital dollars.
 */
export function BalanceView({ notice }: { notice?: ReactNode }) {
  const { money, failed, reload } = useMoney();
  if (failed) {
    return (
      <>
        {notice}
        <Alert
          tone="danger"
          action={
            <Button variant="ghost" size="s" onClick={() => void reload()}>
              Tentar de novo
            </Button>
          }
        >
          <AlertTitle>Não deu para carregar seu saldo</AlertTitle>
          <AlertDescription>Seu dinheiro continua na sua conta.</AlertDescription>
        </Alert>
      </>
    );
  }
  if (money === null) {
    return (
      <>
        {notice}
        <Columns aside={<Skeleton className="h-column-l rounded-xl" />}>
          <Skeleton aria-label="Carregando o saldo" className="h-column-xl rounded-xl" />
          <Skeleton className="h-column-m rounded-xl" />
        </Columns>
      </>
    );
  }
  const withdrawal = withdrawalNotice(money.withdrawals, new Date());
  return (
    <>
      {withdrawal === null ? null : <WithdrawalNotice withdrawal={withdrawal} />}
      {notice}
      <Columns aside={<DigitalDollar rate={money.balance.rate} />}>
        <BalanceSummary balance={money.balance} first={money.withdrawals.length === 0} />
        <WithdrawalsCard withdrawals={money.withdrawals} />
      </Columns>
    </>
  );
}
