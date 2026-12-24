"use client";

import type { ReactNode } from "react";

import { ArchLoader } from "@access/ui/components/arch-loader";
import { useWaiting } from "@access/ui/hooks/use-waiting";

/** A button's icon, which gives its place to the Arco while the button waits. */
export function WaitingIcon({ waiting, children }: { waiting: boolean; children?: ReactNode }) {
  return useWaiting(waiting) ? <ArchLoader size="s" on="button" /> : children;
}
