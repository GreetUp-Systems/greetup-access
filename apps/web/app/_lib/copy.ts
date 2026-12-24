"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Copies a text, and says whether it did. The browsers inside other apps (Instagram, WhatsApp) may
 * refuse the clipboard; the older command, which asks for no permission, is tried then. It copies a
 * selection, so the text goes for an instant to an element nobody sees, without moving the focus.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copySelection(text);
  }
}

function copySelection(text: string): boolean {
  const element = document.createElement("span");
  element.textContent = text;
  element.setAttribute("aria-hidden", "true");
  element.style.cssText =
    "position:fixed;top:0;clip-path:inset(50%);white-space:pre;user-select:text";
  document.body.append(element);
  try {
    window.getSelection()?.selectAllChildren(element);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    window.getSelection()?.removeAllRanges();
    element.remove();
  }
}

export type CopyState = "idle" | "copied" | "failed";

/** A copy button's state: "copied" or "failed" after a click, back to "idle" after `resetMs`. */
export function useCopy(resetMs: number | null = 2500): {
  state: CopyState;
  copy: (text: string) => void;
  reset: () => void;
} {
  const [state, setState] = useState<CopyState>("idle");
  useEffect(() => {
    if (state === "idle" || resetMs === null) {
      return;
    }
    const timer = setTimeout(() => setState("idle"), resetMs);
    return () => clearTimeout(timer);
  }, [state, resetMs]);
  const copy = useCallback((text: string) => {
    void copyText(text).then((copied) => setState(copied ? "copied" : "failed"));
  }, []);
  const reset = useCallback(() => setState("idle"), []);
  return { state, copy, reset };
}

/** "Copiar link" in each state. */
export const copyLinkLabels: Record<CopyState, string> = {
  idle: "Copiar link",
  copied: "Link copiado",
  failed: "Não deu para copiar",
};
