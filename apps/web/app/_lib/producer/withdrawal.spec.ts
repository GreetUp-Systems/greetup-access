import type { Balance, Withdrawal } from "../api/withdrawals";
import { ApiError } from "../api/client";
import {
  amountHint,
  balanceBlock,
  formatSeconds,
  minimumText,
  quoteProblem,
  quoteSeconds,
  rowState,
  sendProblem,
  typedAmount,
  typedCents,
  withdrawalMoment,
  withdrawalNotice,
  withdrawalScene,
} from "./withdrawal";

const now = new Date("2026-12-28T19:20:00.000Z");

const balance: Balance = {
  dollarCents: 16_324,
  estimatedCents: 92_691,
  receivableCents: 92_542,
  rate: 5.6782,
  minimumDollarCents: 1_000,
  pixDocument: "•••.982.247-••",
  withdrawals: "available",
};

const withdrawal = (change: Partial<Withdrawal> = {}): Withdrawal => ({
  id: "w1",
  status: "completed",
  receiveCents: 50_000,
  feeCents: 107,
  dollarCents: 8_824,
  rate: 5.6782,
  quoteExpiresAt: "2026-12-28T19:25:00.000Z",
  payoutCode: "po_1",
  failureCode: null,
  createdAt: "2026-12-28T19:19:00.000Z",
  submittedAt: "2026-12-28T19:20:00.000Z",
  settledAt: "2026-12-28T19:20:04.000Z",
  ...change,
});
const error = (code: string, status = 409) => new ApiError(status, code, "", null);

describe("the amount, typed from the cents", () => {
  it.each([
    ["5", 5, "0,05"],
    ["0,055", 55, "0,55"],
    ["500,00", 50_000, "500,00"],
    ["R$ 1.234,56", 123_456, "1.234,56"],
    ["", 0, ""],
    ["abc", 0, ""],
    ["99999999999999", 999_999_999, "9.999.999,99"],
  ])("%s", (typed, cents, shown) => {
    expect(typedCents(typed)).toBe(cents);
    expect(typedAmount(cents)).toBe(shown);
  });
});

describe("the balance", () => {
  it("says why it cannot be withdrawn", () => {
    expect(balanceBlock(balance)).toBeNull();
    expect(balanceBlock({ ...balance, dollarCents: 0 })).toBe("empty");
    expect(balanceBlock({ ...balance, dollarCents: 999 })).toBe("below_minimum");
    expect(balanceBlock({ ...balance, dollarCents: 0, withdrawals: "paused" })).toBe("paused");
  });

  it("gives the minimum in dollars, and in reais when there is a rate", () => {
    expect(minimumText(balance)).toBe("US$ 10, hoje R$ 56,79");
    expect(minimumText({ ...balance, rate: null })).toBe("US$ 10");
  });

  it("answers an amount that cannot be received", () => {
    expect(amountHint(balance, null)).toBe("Até R$ 925,42");
    expect(amountHint(balance, "insufficient_balance")).toBe("Você pode receber até R$ 925,42");
    expect(amountHint(balance, "below_minimum")).toBe("O mínimo é US$ 10, hoje R$ 56,79");
  });
});

describe("the withdrawals", () => {
  it.each([
    ["submitting", "sending"],
    ["processing", "sending"],
    ["on_hold", "in_review"],
    ["completed", "paid"],
    ["refunded", "returned"],
    ["failed", "unfinished"],
  ] as const)("%s is shown as %s", (status, state) => {
    expect(rowState(status)).toBe(state);
  });

  it("have the day near today by its name", () => {
    expect(withdrawalMoment(withdrawal(), now)).toBe("Hoje, 16h20");
    expect(withdrawalMoment(withdrawal({ submittedAt: "2026-12-27T12:00:00.000Z" }), now)).toBe(
      "Ontem, 9h",
    );
    expect(withdrawalMoment(withdrawal({ submittedAt: "2026-12-18T17:02:00.000Z" }), now)).toBe(
      "18 dez, 14h02",
    );
  });

  it("warn of the money that stayed with BlindPay for as long as it does", () => {
    const old = withdrawal({ id: "old", status: "failed", settledAt: "2026-10-01T00:00:00.000Z" });
    expect(withdrawalNotice([withdrawal(), old], now)?.id).toBe("old");
  });

  it("warn of a refused Pix only while it is the last one, and for a week", () => {
    const refused = withdrawal({ id: "refused", status: "refunded" });
    expect(withdrawalNotice([refused], now)?.id).toBe("refused");
    expect(withdrawalNotice([withdrawal(), refused], now)).toBeNull();
    expect(
      withdrawalNotice([{ ...refused, settledAt: "2026-12-20T00:00:00.000Z" }], now),
    ).toBeNull();
    expect(withdrawalNotice([], now)).toBeNull();
  });
});

describe("the way of the Pix", () => {
  it("lets the producer leave only once BlindPay has it", () => {
    expect(withdrawalScene(withdrawal({ status: "submitting" }), null)).toMatchObject({
      title: "Enviando seu saque",
      steps: ["in_progress", "pending", "pending"],
      canLeave: false,
    });
    expect(withdrawalScene(withdrawal({ status: "processing" }), "•••.982.247-••")).toMatchObject({
      description:
        "R$ 500,00 para o seu CPF •••.982.247\u2011••. Costuma cair em minutos. Você pode sair desta tela.",
      steps: ["done", "in_progress", "pending"],
      canLeave: true,
    });
    expect(withdrawalScene(withdrawal(), null)).toMatchObject({
      title: "Pix enviado",
      steps: ["done", "done", "done"],
    });
  });
});

describe("what went wrong", () => {
  it.each([
    ["below_minimum", "below_minimum"],
    ["withdrawal_in_progress", "in_progress"],
    ["withdrawals_paused", "paused"],
    ["withdrawal_provider_unavailable", "failed"],
  ])("with the quote: %s", (code, problem) => {
    expect(quoteProblem(error(code))).toBe(problem);
  });

  it("before BlindPay had the withdrawal", () => {
    expect(sendProblem(error("quote_expired"))).toBe("changed");
    expect(sendProblem(error("withdrawal_payment_unexpected", 502))).toBe("not_sent");
    expect(sendProblem(new Error("the wallet refused"))).toBe("not_signed");
  });
});

describe("the time of a quote", () => {
  it("ends 30 seconds before BlindPay's, when the API stops taking the signature", () => {
    expect(quoteSeconds(withdrawal(), now.getTime())).toBe(270);
    expect(formatSeconds(270)).toBe("4:30");
    expect(formatSeconds(9)).toBe("0:09");
    expect(quoteSeconds(withdrawal(), now.getTime() + 290_000)).toBe(0);
  });
});
