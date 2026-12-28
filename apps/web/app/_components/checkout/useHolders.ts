"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getHolderSuggestion, type HolderField, type PurchaseView } from "../../_lib/api/purchases";
import {
  draftsOf,
  emptyHolder,
  type HolderDraft,
  type HolderErrors,
  holderProblems,
  isReady,
  tidyName,
  toHolder,
} from "../../_lib/holders";
import { maskCpf } from "../../_lib/producer/masks";
import { useSession } from "../../_lib/session";
import type { SaveHolders } from "./useCheckout";

/** Where the focus goes after the screen changes: a field, or the first empty one of the ticket. */
type FocusTarget = HolderField | "first";

export interface HoldersForm {
  drafts: readonly HolderDraft[];
  open: number;
  errors: HolderErrors;
  /** The ticket of the account's owner. */
  mine: number | null;
  /** No other ticket is missing: the action leaves for the review. */
  last: boolean;
  focus: { target: FocusTarget; turn: number } | null;
  ready: (index: number) => boolean;
  openAt: (index: number) => void;
  change: (field: HolderField, value: string) => void;
  leave: (field: HolderField) => void;
  toggleMine: () => void;
  /** "Próximo ingresso" and "Revisar pedido". Resolves true once the whole list is saved. */
  next: () => Promise<boolean>;
}

/**
 * Who uses each ticket, one at a time (SPEC-019 §7). What was typed stays here while the order is made
 * again: a reservation that ended does not start the person over (T3).
 */
export function useHolders(purchase: PurchaseView | null, save: SaveHolders): HoldersForm {
  const { state, getToken } = useSession();
  const account = state.status === "authenticated" ? state.account.user.email : "";
  const requiresDocument = purchase?.requiresHolderDocument ?? false;
  const [drafts, setDrafts] = useState<readonly HolderDraft[]>([]);
  const [open, setOpen] = useState(0);
  const [errors, setErrors] = useState<HolderErrors>({});
  const [mine, setMine] = useState<number | null>(null);
  const [focus, setFocus] = useState<HoldersForm["focus"]>(null);
  const [suggestion, setSuggestion] = useState<Pick<
    HolderDraft,
    "firstName" | "lastName" | "email"
  > | null>(null);

  // Once per page: an order made again keeps what was typed.
  if (purchase !== null && drafts.length === 0) {
    setDrafts(draftsOf(purchase));
  }

  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const waiting = purchase?.status === "initiated";
  useEffect(() => {
    if (!waiting) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const { firstName, lastName, email } = await getHolderSuggestion(await tokenRef.current());
        if (!cancelled) {
          setSuggestion({ firstName: firstName ?? "", lastName: lastName ?? "", email });
        }
      } catch {
        // Without it the person types; "Este é meu" is only a shortcut.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [waiting]);

  const focusOn = (target: FocusTarget): void =>
    setFocus((current) => ({ target, turn: (current?.turn ?? 0) + 1 }));
  const put = (index: number, fields: Partial<HolderDraft>): void =>
    setDrafts((current) =>
      current.map((draft, at) => (at === index ? { ...draft, ...fields } : draft)),
    );
  const othersOf = (index: number): HolderDraft[] => drafts.filter((_, at) => at !== index);
  const missing = drafts.findIndex((draft, at) => at !== open && !isReady(draft, requiresDocument));

  const openAt = useCallback((index: number): void => {
    setOpen(index);
    setErrors({});
    focusOn("first");
  }, []);

  const next = async (): Promise<boolean> => {
    const draft = drafts[open];
    if (draft === undefined) {
      return false;
    }
    const found = holderProblems(draft, requiresDocument, othersOf(open));
    setErrors(found);
    const [wrong] = Object.keys(found) as HolderField[];
    if (wrong !== undefined) {
      focusOn(wrong);
      return false;
    }
    // Enter goes on without leaving the field, which is what tidies a name.
    put(open, {
      firstName: tidyName(draft.firstName, "first"),
      lastName: tidyName(draft.lastName, "last"),
    });
    if (missing >= 0) {
      openAt(missing);
      return false;
    }
    const result = await save(drafts.map((each) => toHolder(each, requiresDocument)));
    if (result.status !== "invalid") {
      return result.status === "saved";
    }
    const [first] = [...result.problems].sort(([left], [right]) => left - right);
    if (first !== undefined) {
      const [index, problems] = first;
      setOpen(index);
      setErrors(problems);
      focusOn((Object.keys(problems) as HolderField[])[0] ?? "first");
    }
    return false;
  };

  return {
    drafts,
    open,
    errors,
    mine,
    last: missing < 0,
    focus,
    ready: (index) => {
      const draft = drafts[index];
      return draft !== undefined && isReady(draft, requiresDocument);
    },
    openAt,
    change: (field, value) => {
      put(open, { [field]: field === "document" ? maskCpf(value) : value });
      setErrors((current) => {
        const rest = { ...current };
        delete rest[field];
        return rest;
      });
    },
    leave: (field) => {
      const value = drafts[open]?.[field] ?? "";
      if (value.trim() !== "" && (field === "firstName" || field === "lastName")) {
        put(open, { [field]: tidyName(value, field === "firstName" ? "first" : "last") });
      }
    },
    toggleMine: () => {
      const turningOn = mine !== open;
      setMine(turningOn ? open : null);
      setErrors({});
      if (!turningOn) {
        put(open, { firstName: "", lastName: "", email: "" });
        return;
      }
      const typed = drafts[open] ?? emptyHolder;
      put(open, {
        firstName: suggestion?.firstName || typed.firstName,
        lastName: suggestion?.lastName || typed.lastName,
        email: suggestion?.email ?? account,
      });
      focusOn("first");
    },
    next,
  };
}
