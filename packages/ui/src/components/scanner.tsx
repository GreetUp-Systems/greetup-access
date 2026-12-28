import { CircleCheck, CircleX, Clock, type LucideIcon, TriangleAlert, WifiOff } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@access/ui/components/button";
import { cn } from "@access/ui/lib/utils";

type ScanTone = "success" | "warning" | "danger";

/**
 * Figma: Visor (714:22), Estado = Aguardando · Conferindo · Liberado · Atenção · Erro. Where the QR
 * code is read: four corners that close, in the color of the result. Decorative: the result is said
 * in words beside it.
 */
function Viewfinder({
  state,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { state: "waiting" | "checking" | ScanTone }) {
  return (
    <svg
      data-slot="viewfinder"
      data-state={state}
      aria-hidden
      viewBox="0 0 280 280"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      className={cn("viewfinder aspect-square overflow-visible", className)}
      {...props}
    >
      <rect x="1.5" y="1.5" width="277" height="277" rx="28" pathLength={100} />
    </svg>
  );
}

const results = {
  admitted: { icon: CircleCheck, tone: "success" },
  already_used: { icon: TriangleAlert, tone: "warning" },
  other_event: { icon: TriangleAlert, tone: "warning" },
  invalid: { icon: CircleX, tone: "danger" },
  offline: { icon: WifiOff, tone: "warning" },
  closed: { icon: Clock, tone: "warning" },
} as const satisfies Record<string, { icon: LucideIcon; tone: ScanTone }>;

type ScanResultKind = keyof typeof results;

const tones: Record<ScanTone, { mark: string; title: string }> = {
  success: { mark: "bg-bg-success", title: "text-text-success" },
  warning: { mark: "bg-bg-warning", title: "text-text-warning" },
  danger: { mark: "bg-bg-danger", title: "text-text-danger" },
};

/** Figma: the chips of the code and of the ticket type, to check by eye. */
function ScanChip({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex h-status-m items-center gap-1-5 rounded-full bg-glass-lens px-2-5 type-badge-m text-text-primary [&_svg]:size-icon-status-m",
        className,
      )}
      {...props}
    />
  );
}

interface ScanResultProps {
  /** Figma: Estado. */
  result: ScanResultKind;
  title: string;
  description?: string | undefined;
  /** Figma: Titular. Who uses the ticket, to compare with a document: the largest words of the sheet. */
  holderName?: string | undefined;
  /** Figma: Instrução, under the name. */
  instruction?: string | undefined;
  /** Figma: Código, Tipo de ingresso and CPF (masked); only when a ticket was recognized. */
  ticket?: { code: string; ticketType: string; document?: string | undefined } | undefined;
  /** Figma: Complemento, "Usado às 21:42". */
  note?: string | undefined;
  action: string;
  onAction: () => void;
  /** The result leaves by itself after this time, shown over the button. */
  leavesInMs?: number | undefined;
  className?: string;
}

/**
 * Figma: Resultado do leitor (119:447). A neutral glass sheet under the viewfinder; only the mark and
 * the title take the color. Read in a second, in the dark, with a line waiting.
 */
function ScanResult({
  result,
  title,
  description,
  holderName,
  instruction,
  ticket,
  note,
  action,
  onAction,
  leavesInMs,
  className,
}: ScanResultProps) {
  const { icon: Icon, tone } = results[result];
  return (
    <div
      data-slot="scan-result"
      data-result={result}
      className={cn(
        "glass rise relative flex w-full max-w-filter-panel flex-col gap-4 rounded-xl p-5",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "plate-pop flex size-control-lg shrink-0 items-center justify-center rounded-full text-(--palette-brand-midnight) [&_svg]:size-icon-lg",
            tones[tone].mark,
          )}
        >
          <Icon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className={cn("type-resultado-titulo", tones[tone].title)}>{title}</strong>
          {description === undefined ? null : (
            <span className="type-body-m text-text-secondary">{description}</span>
          )}
        </span>
      </div>
      {holderName === undefined ? null : (
        <div className="flex flex-col gap-1">
          <p className="type-heading-h2 wrap-anywhere text-text-primary">{holderName}</p>
          {instruction === undefined ? null : (
            <p className="type-body-m text-text-secondary">{instruction}</p>
          )}
        </div>
      )}
      {ticket === undefined ? null : (
        <div className="flex flex-wrap gap-2">
          <ScanChip className="type-mono-m">{ticket.code}</ScanChip>
          <ScanChip>{ticket.ticketType}</ScanChip>
          {ticket.document === undefined ? null : (
            <ScanChip className="tabular-nums">CPF {ticket.document}</ScanChip>
          )}
          {note === undefined ? null : (
            <ScanChip className="bg-bg-warning-subtle text-text-warning">
              <Clock aria-hidden />
              {note}
            </ScanChip>
          )}
        </div>
      )}
      <Button
        variant="inverse"
        size="l"
        autoFocus
        className="relative w-full overflow-hidden"
        onClick={onAction}
      >
        {leavesInMs === undefined ? null : (
          <span
            aria-hidden
            className="scan-next absolute inset-0"
            style={{ animationDuration: `${leavesInMs}ms` }}
          />
        )}
        <span className="relative">{action}</span>
      </Button>
    </div>
  );
}

const scanTone = (result: ScanResultKind): ScanTone => results[result].tone;

/** Figma: Dica do leitor, what to do or what is happening, on glass under the viewfinder. */
function ScanHint({ children }: { children: ReactNode }) {
  return (
    <span
      data-slot="scan-hint"
      className="glass relative rounded-full px-4 py-2-5 type-body-m text-text-primary"
    >
      {children}
    </span>
  );
}

export { ScanHint, ScanResult, type ScanResultKind, scanTone, Viewfinder };
