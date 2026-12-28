"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  type Balance,
  getBalance,
  listWithdrawals,
  type Withdrawal,
} from "../../../_lib/api/withdrawals";
import { isMoving } from "../../../_lib/producer/withdrawal";
import { useSession } from "../../../_lib/session";
import { useProducer } from "../ProducerContext";

export interface Money {
  balance: Balance;
  /** The latest first. */
  withdrawals: Withdrawal[];
}

interface MoneyContextValue {
  /** Null until it is read, and for a producer who never received. */
  money: Money | null;
  /** The first reading failed: the balance is never shown as zero because of it. */
  failed: boolean;
  reload: () => Promise<void>;
  /** The CPF the producer has just confirmed, known before the next reading. */
  setPixDocument: (document: string) => void;
}

const MoneyContext = createContext<MoneyContextValue | null>(null);

/** While a withdrawal is on its way and the page is in view. */
const MOVING_MS = 10_000;

/**
 * The producer's money, for the Recebimento and the withdrawal (SPEC-011): read when they open, when
 * the person comes back to the page, and every few seconds while a withdrawal is on its way. A later
 * reading that fails keeps what is on the screen.
 */
export function MoneyProvider({ children }: { children: ReactNode }) {
  const { producer } = useProducer();
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [money, setMoney] = useState<Money | null>(null);
  const [failed, setFailed] = useState(false);
  // A paused verification may already have money: the balance says.
  const enabled =
    producer.onboardingStatus === "ready" || producer.compliance.status === "compliance_request";

  const reading = useRef(0);
  const reload = useCallback(async (): Promise<void> => {
    const turn = (reading.current += 1);
    try {
      const token = await tokenRef.current();
      const [balance, withdrawals] = await Promise.all([getBalance(token), listWithdrawals(token)]);
      if (turn === reading.current) {
        setMoney({ balance, withdrawals });
        setFailed(false);
      }
    } catch {
      if (turn === reading.current) {
        setFailed(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    void reload();
    const onVisible = (): void => {
      if (document.visibilityState === "visible") {
        void reload();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled, reload]);

  const moving = money?.withdrawals.some(isMoving) ?? false;
  useEffect(() => {
    if (!moving) {
      return;
    }
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void reload();
      }
    }, MOVING_MS);
    return () => clearInterval(timer);
  }, [moving, reload]);

  const setPixDocument = useCallback((pixDocument: string) => {
    setMoney((current) =>
      current === null ? null : { ...current, balance: { ...current.balance, pixDocument } },
    );
  }, []);

  const value = useMemo(
    () => ({ money, failed: failed && money === null, reload, setPixDocument }),
    [money, failed, reload, setPixDocument],
  );
  return <MoneyContext.Provider value={value}>{children}</MoneyContext.Provider>;
}

export function useMoney(): MoneyContextValue {
  const context = useContext(MoneyContext);
  if (context === null) {
    throw new Error("useMoney must be used inside the Recebimento.");
  }
  return context;
}
