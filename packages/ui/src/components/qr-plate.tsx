"use client";

import QRCode from "qrcode";
import { type ComponentProps, useEffect, useRef, useState } from "react";

import { ArchLoader } from "@access/ui/components/arch-loader";
import { QrCode } from "@access/ui/components/qr-code";
import { motionAllowed } from "@access/ui/lib/motion";
import { moduleScale, qrModules } from "@access/ui/lib/qr-motion";
import { cn } from "@access/ui/lib/utils";

/** What the plate shows: waiting for a code, the code, or how the payment ended. */
type QrPlateState = "loading" | "code" | "received" | "failed";

type QrPlateProps = Omit<ComponentProps<"div">, "children"> & {
  state: QrPlateState;
  /** What the code carries; needed while `state` is "code". */
  value?: string | undefined;
  /** What a screen reader hears instead of the code. */
  label: string;
  /** A light runs around the plate: the code waits for something to happen (a payment). */
  listening?: boolean;
  /** The plate comes with a change of scene: a code it already brings is built, not just there. */
  entering?: boolean;
  /** How long the code takes to build. */
  openingMs?: number;
};

interface Movement {
  direction: "open" | "close";
  value: string;
}

const closingMs = 620;

/**
 * Figma: Placa do QR (61:266, 59:366), always light in any theme. One piece from the Pix to the
 * ticket (SPEC-014 M14): the code builds from the center and, when the payment arrives or fails,
 * closes into the mark. What was already there when the page opened is shown still, and a code that
 * is ready never moves, so a camera reads it.
 */
function QrPlate({
  state,
  value,
  label,
  listening = false,
  entering = false,
  openingMs = 800,
  className,
  ...props
}: QrPlateProps) {
  const [shown, setShown] = useState({ state, value });
  const [movement, setMovement] = useState<Movement | null>(() =>
    entering && state === "code" && value !== undefined && motionAllowed()
      ? { direction: "open", value }
      : null,
  );
  const [changed, setChanged] = useState(false);

  if (shown.state !== state || shown.value !== value) {
    setShown({ state, value });
  }
  // Another code in the same state just takes the place of the first: only a change of state moves.
  if (shown.state !== state) {
    setChanged(true);
    if (!motionAllowed()) {
      setMovement(null);
    } else if (state === "code" && value !== undefined) {
      setMovement({ direction: "open", value });
    } else if (shown.state === "code" && shown.value !== undefined && state !== "loading") {
      setMovement({ direction: "close", value: shown.value });
    } else {
      setMovement(null);
    }
  }

  const ended = (state === "received" || state === "failed") && movement === null;

  return (
    <div
      data-slot="qr-plate"
      data-state={state}
      className={cn(
        "relative flex size-qr-plate items-center justify-center rounded-lg border border-border-subtle bg-(--palette-brand-creme)",
        ended && changed && "plate-pop",
        className,
      )}
      {...props}
    >
      {state === "loading" ? <ArchLoader size="l" on="plate" /> : null}
      {state === "code" && value !== undefined ? (
        <QrCode
          value={value}
          label={label}
          className={cn("size-qr", movement !== null && "opacity-0")}
        />
      ) : null}
      {movement === null ? null : (
        <MovingCode
          key={`${movement.direction}:${movement.value}`}
          {...movement}
          durationMs={movement.direction === "open" ? openingMs : closingMs}
          onDone={() => setMovement(null)}
        />
      )}
      {ended ? <Mark kind={state} drawn={changed} /> : null}
      {state === "code" && listening ? (
        <svg
          aria-hidden
          viewBox="0 0 214 214"
          fill="none"
          className="pointer-events-none absolute -inset-2 overflow-visible text-border-accent"
        >
          <rect
            x="1.5"
            y="1.5"
            width="211"
            height="211"
            rx="22"
            pathLength={800}
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="plate-light"
          />
        </svg>
      ) : null}
    </div>
  );
}

/** The code on its way in or out, drawn on a canvas over the plate; the still code is the SVG. */
function MovingCode({
  direction,
  value,
  durationMs,
  onDone,
}: Movement & { durationMs: number; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas === null || context === null || context === undefined) {
      doneRef.current();
      return;
    }
    const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
    const dark = qrModules(modules.size, (row, column) => modules.get(row, column) === 1);
    const side = canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1);
    canvas.width = side;
    canvas.height = side;
    context.fillStyle = getComputedStyle(canvas).color;
    const unit = side / modules.size;
    const middle = side / 2;

    let frame = 0;
    let startedAt: number | null = null;
    const draw = (now: number): void => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / durationMs);
      context.clearRect(0, 0, side, side);
      for (const { column, row, distance } of dark) {
        const scale = moduleScale(direction, progress, distance);
        if (scale <= 0) {
          continue;
        }
        // Closing, each module also travels to the center.
        const pull = direction === "close" ? 1 - scale : 0;
        const x = (column + 0.5) * unit;
        const y = (row + 0.5) * unit;
        const size = unit * scale;
        context.fillRect(
          x + (middle - x) * pull - size / 2,
          y + (middle - y) * pull - size / 2,
          size,
          size,
        );
      }
      if (progress < 1) {
        frame = requestAnimationFrame(draw);
      } else {
        doneRef.current();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [direction, value, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute size-qr text-(--palette-brand-midnight)"
    />
  );
}

const marks = {
  received: { className: "text-(--palette-green-700)", paths: ["M41 70l19 19 37-41"] },
  failed: { className: "text-(--palette-red-700)", paths: ["M68 36v40", "M68 98v1"] },
} as const;

/** Figma: Confirmação (614:132) and Falha: the circle and then the sign, by their strokes. */
function Mark({ kind, drawn }: { kind: keyof typeof marks; drawn: boolean }) {
  const { className, paths } = marks[kind];
  return (
    <svg
      aria-hidden
      data-slot="qr-plate-mark"
      viewBox="0 0 136 136"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("w-2/3", className)}
    >
      <circle
        cx="68"
        cy="68"
        r="64"
        pathLength={100}
        strokeWidth="7"
        transform="rotate(-90 68 68)"
        className={cn(drawn && "mark-draw")}
      />
      {paths.map((path) => (
        <path
          key={path}
          d={path}
          pathLength={100}
          strokeWidth="11"
          className={cn(drawn && "mark-draw delay-(--duration-troca)")}
        />
      ))}
    </svg>
  );
}

export { QrPlate, type QrPlateProps, type QrPlateState };
