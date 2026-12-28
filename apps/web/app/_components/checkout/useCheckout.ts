"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "../../_lib/api/client";
import {
  createPix,
  createPurchase,
  getPurchase,
  type Holder,
  type PurchaseView,
  saveHolders as putHolders,
} from "../../_lib/api/purchases";
import {
  changedPurchase,
  type CreationNotice,
  creationNotice,
  pixNotice,
} from "../../_lib/checkout";
import { type HolderProblems, holdersComplete, saveHoldersFailure } from "../../_lib/holders";
import { useSession } from "../../_lib/session";

/** Figma: the review's toasts (Esgotou 175:2013, Total mudou 175:4622, Erro de conexão 175:4714). */
export type ReviewNotice = "sold_out" | "total_changed" | "connection";

/** Saves who uses each ticket: saved, what to correct, or stopped by what the screen now shows. */
export type SaveHolders = (
  holders: readonly Holder[],
) => Promise<{ status: "saved" | "stopped" } | { status: "invalid"; problems: HolderProblems }>;

type Loaded =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "failed" }
  | { status: "ready"; purchase: PurchaseView };

// The chooser's notices for a total out of the Pix range (SPEC-014 §7).
const backToChooser = {
  below_minimum: "valor-minimo",
  above_maximum: "valor-maximo",
} as const;

/**
 * The checkout of one order (SPEC-014 §7): reads it, generates the Pix for the total shown, and
 * turns every refusal into its screen. An expired reservation is created again with the same
 * choice and the same holders, so the buyer does not start over.
 */
export function useCheckout(purchaseId: string) {
  const router = useRouter();
  const { state, getToken } = useSession();
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const [notice, setNotice] = useState<ReviewNotice | null>(null);
  const [busy, setBusy] = useState(false);
  const authenticated = state.status === "authenticated";
  // Read once per order and session: a token function that changes identity must not reload the
  // order in the middle of a step (an expired reservation reads as payment_failed).
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  useEffect(() => {
    if (!authenticated) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const purchase = await getPurchase(await tokenRef.current(), purchaseId);
        if (!cancelled) {
          setLoaded({ status: "ready", purchase });
        }
      } catch (error) {
        if (!cancelled) {
          setLoaded(
            error instanceof ApiError && error.status === 404
              ? { status: "missing" }
              : { status: "failed" },
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authenticated, purchaseId]);

  const show = useCallback(
    (purchase: PurchaseView) => setLoaded({ status: "ready", purchase }),
    [],
  );

  const toEvent = useCallback(
    (purchase: PurchaseView, aviso?: string) =>
      router.push(
        `/e/${encodeURIComponent(purchase.event.slug)}${aviso === undefined ? "" : `?aviso=${aviso}`}`,
      ),
    [router],
  );

  /** A new order with the same choice and the same people, or why it could not be created. */
  const recreate = useCallback(
    async (previous: PurchaseView): Promise<PurchaseView | CreationNotice> => {
      let fresh: PurchaseView;
      try {
        fresh = await createPurchase(
          await getToken(),
          { ticketTypeId: previous.ticketTypeId, quantity: previous.quantity },
          crypto.randomUUID(),
        );
      } catch (error) {
        return creationNotice(error);
      }
      if (!holdersComplete(previous)) {
        return fresh;
      }
      try {
        return await putHolders(await getToken(), fresh.id, previous.holders);
      } catch {
        // The order is made; the screen asks for the holders again (SPEC-019 T3).
        return fresh;
      }
    },
    [getToken],
  );

  /** The same screen goes on with a new order; only the address follows it. */
  const follow = useCallback(
    (fresh: PurchaseView): void => {
      window.history.replaceState(null, "", `/checkout/${fresh.id}`);
      show(fresh);
    },
    [show],
  );

  // Where a failed re-creation leads from the review: Esgotou, the chooser, or a retry.
  const showCreationFailure = useCallback(
    (previous: PurchaseView, kind: CreationNotice): void => {
      if (kind === "sold_out") {
        setNotice("sold_out");
      } else if (kind === "below_minimum" || kind === "above_maximum") {
        toEvent(previous, backToChooser[kind]);
      } else if (kind === "event_closed") {
        toEvent(previous);
      } else {
        setNotice("connection");
      }
    },
    [toEvent],
  );

  const pay = useCallback(
    async (purchase: PurchaseView, allowRecreate: boolean): Promise<void> => {
      try {
        show(await createPix(await getToken(), purchase.id, purchase.totalCents ?? 0));
      } catch (error) {
        const kind = pixNotice(error);
        if (kind === "total_changed") {
          const updated = changedPurchase(error);
          if (updated !== null) {
            show(updated);
          }
          setNotice("total_changed");
        } else if (kind === "expired" && allowRecreate) {
          const fresh = await recreate(purchase);
          if (typeof fresh === "string") {
            showCreationFailure(purchase, fresh);
            return;
          }
          follow(fresh);
          if (!holdersComplete(fresh)) {
            return;
          }
          if (fresh.totalCents === purchase.totalCents) {
            await pay(fresh, false);
          } else {
            setNotice("total_changed");
          }
        } else if (kind === "not_completed" || kind === "holders_missing") {
          try {
            show(await getPurchase(await getToken(), purchase.id));
          } catch {
            setNotice("connection");
          }
        } else if (kind === "below_minimum" || kind === "above_maximum") {
          toEvent(purchase, backToChooser[kind]);
        } else {
          setNotice("connection");
        }
      }
    },
    [follow, getToken, recreate, show, showCreationFailure, toEvent],
  );

  /**
   * "Revisar pedido": the whole list, before any Pix. A reservation that ended is made again with the
   * same choice, and the list goes with it.
   */
  const saveHolders: SaveHolders = useCallback(
    async (holders) => {
      if (loaded.status !== "ready" || busy) {
        return { status: "stopped" };
      }
      setBusy(true);
      setNotice(null);
      let purchase = loaded.purchase;
      try {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            show(await putHolders(await getToken(), purchase.id, holders));
            return { status: "saved" };
          } catch (error) {
            const failure = saveHoldersFailure(error);
            if (failure.kind === "invalid") {
              return { status: "invalid", problems: failure.problems };
            }
            if (failure.kind === "moved_on") {
              show(await getPurchase(await getToken(), purchase.id));
              return { status: "stopped" };
            }
            if (failure.kind === "connection" || attempt > 0) {
              setNotice("connection");
              return { status: "stopped" };
            }
            const fresh = await recreate({ ...purchase, holders: [] });
            if (typeof fresh === "string") {
              showCreationFailure(purchase, fresh);
              return { status: "stopped" };
            }
            follow(fresh);
            purchase = fresh;
          }
        }
      } catch {
        setNotice("connection");
      } finally {
        setBusy(false);
      }
      return { status: "stopped" };
    },
    [busy, follow, getToken, loaded, recreate, show, showCreationFailure],
  );

  /** "Gerar Pix", and "Tentar de novo" after a connection error. */
  const generatePix = useCallback(async (): Promise<void> => {
    if (loaded.status !== "ready" || busy) {
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await pay(loaded.purchase, true);
    } finally {
      setBusy(false);
    }
  }, [busy, loaded, pay]);

  /** "Tentar novamente" after a payment that did not complete: a new order, same choice. */
  const retryPurchase = useCallback(async (): Promise<void> => {
    if (loaded.status !== "ready" || busy) {
      return;
    }
    setBusy(true);
    const fresh = await recreate(loaded.purchase);
    if (typeof fresh !== "string") {
      router.push(`/checkout/${fresh.id}`);
    } else if (fresh === "below_minimum" || fresh === "above_maximum") {
      toEvent(loaded.purchase, backToChooser[fresh]);
    } else {
      // Sold out, closed or unreachable: the event page shows where things stand.
      toEvent(loaded.purchase);
    }
    setBusy(false);
  }, [busy, loaded, recreate, router, toEvent]);

  return { loaded, notice, busy, saveHolders, generatePix, retryPurchase, toEvent, show };
}
