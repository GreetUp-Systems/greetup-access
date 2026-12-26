import { cn } from "@access/ui/lib/utils";
import type { ReactNode } from "react";

/** The solid card of the Painel's lists (SPEC-018 B1): bg/surface, radius/xl. */
export function DashboardCard({
  label,
  className,
  children,
}: {
  label: string;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-surface p-5 md:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}
