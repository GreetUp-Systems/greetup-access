"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  quoteWithdrawal,
  type Withdrawal,
  type WithdrawalRequest,
} from "../../../_lib/api/withdrawals";
import { type QuoteProblem, quoteProblem, quoteSeconds } from "../../../_lib/producer/withdrawal";
import { useSession } from "../../../_lib/session";

/** From the last digit to the question: whoever types 500,00 asks once. */
const TYPING_MS = 500;

export type Quote =
  | { status: "idle" }
  | { status: "asking"; previous: Withdrawal | null }
  | { status: "ready"; withdrawal: Withdrawal }
  | { status: "refused"; problem: QuoteProblem };

/**
 * BlindPay's quote for what the producer typed, or for everything (SPEC-011 W5). It is asked again when it
 * ends, while the page is in view, so the amounts on the screen are always the ones that can be
 * confirmed; nothing is ever confirmed by itself.
 */
export function useWithdrawalQuote(request: WithdrawalRequest | null): {
  quote: Quote;
  /** For how long the quote on the screen still holds; null without one. */
  seconds: number | null;
  /** Asks the same amount again. */
  refresh: () => void;
} {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [quote, setQuote] = useState<Quote>({ status: "idle" });
  const [seconds, setSeconds] = useState<number | null>(null);
  const [turn, setTurn] = useState(0);
  const receiveCents =
    request === null ? null : "all" in request ? ("all" as const) : request.receiveCents;

  useEffect(() => {
    if (receiveCents === null) {
      setQuote({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setQuote((current) => ({
      status: "asking",
      previous:
        current.status === "ready"
          ? current.withdrawal
          : current.status === "asking"
            ? current.previous
            : null,
    }));
    const timer = setTimeout(
      () => {
        void (async () => {
          try {
            const withdrawal = await quoteWithdrawal(
              await tokenRef.current(),
              receiveCents === "all" ? { all: true } : { receiveCents },
              controller.signal,
            );
            if (!controller.signal.aborted) {
              setQuote({ status: "ready", withdrawal });
            }
          } catch (error) {
            if (!controller.signal.aborted) {
              setQuote({ status: "refused", problem: quoteProblem(error) });
            }
          }
        })();
      },
      receiveCents === "all" ? 0 : TYPING_MS,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [receiveCents, turn]);

  const refresh = useCallback(() => setTurn((value) => value + 1), []);

  const ready = quote.status === "ready" ? quote.withdrawal : null;
  useEffect(() => {
    if (ready === null) {
      setSeconds(null);
      return;
    }
    const tick = (): void => {
      const left = quoteSeconds(ready, Date.now());
      setSeconds(left);
      if (left === 0 && document.visibilityState === "visible") {
        refresh();
      }
    };
    tick();
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
  }, [ready, refresh]);

  return { quote, seconds, refresh };
}
