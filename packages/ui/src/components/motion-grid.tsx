"use client";

import { Component, createRef, type ReactNode } from "react";

import { motionAllowed } from "@access/ui/lib/motion";
import { cn } from "@access/ui/lib/utils";

// Tokens duration/troca and duration/entrada, and easing/entrada: the Web Animations API takes no
// CSS variables.
const leaveMs = 240;
const moveMs = 420;
const staggerMs = 35;
const mostStaggerMs = 240;
const easing = "cubic-bezier(0.16, 0.9, 0.24, 1)";

interface Place {
  left: number;
  top: number;
  width: number;
}

interface Snapshot {
  places: Map<string, Place>;
  /** Copies of the items about to leave, to fade where they were. */
  leaving: Array<{ copy: HTMLElement; place: Place }>;
}

interface MotionGridProps {
  /** One per child `<li data-motion-id>`, in order. */
  ids: readonly string[];
  className?: string;
  "aria-label"?: string;
  "aria-busy"?: boolean | undefined;
  children: ReactNode;
}

/**
 * A list whose items keep their identity when it changes (SPEC-016 S27): who stays slides to the
 * new place, who leaves fades where it was, and who arrives rises. A class, for the measure React
 * only offers right before the page changes. With less motion the list just changes.
 */
class MotionGrid extends Component<MotionGridProps> {
  private readonly list = createRef<HTMLUListElement>();
  private readonly ghosts = createRef<HTMLDivElement>();

  private items(): HTMLElement[] {
    return [
      ...(this.list.current?.querySelectorAll<HTMLElement>(":scope > [data-motion-id]") ?? []),
    ];
  }

  private place(item: HTMLElement): Place {
    return { left: item.offsetLeft, top: item.offsetTop, width: item.offsetWidth };
  }

  override getSnapshotBeforeUpdate(previous: MotionGridProps): Snapshot | null {
    const { ids } = this.props;
    if (previous.ids.join() === ids.join() || !motionAllowed()) {
      return null;
    }
    const staying = new Set(ids);
    const snapshot: Snapshot = { places: new Map(), leaving: [] };
    for (const item of this.items()) {
      const id = item.dataset.motionId ?? "";
      const place = this.place(item);
      snapshot.places.set(id, place);
      if (!staying.has(id)) {
        const copy = item.cloneNode(true) as HTMLElement;
        copy.removeAttribute("data-motion-id");
        snapshot.leaving.push({ copy, place });
      }
    }
    return snapshot;
  }

  override componentDidUpdate(
    _props: MotionGridProps,
    _state: unknown,
    snapshot: Snapshot | null,
  ): void {
    if (snapshot === null) {
      return;
    }
    for (const { copy, place } of snapshot.leaving) {
      const ghost = document.createElement("div");
      ghost.style.cssText = `position:absolute;left:${place.left}px;top:${place.top}px;width:${place.width}px`;
      ghost.append(...copy.childNodes);
      this.ghosts.current?.append(ghost);
      ghost.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.94)" }], {
        duration: leaveMs,
        fill: "forwards",
      }).onfinish = () => ghost.remove();
    }
    let arrived = 0;
    for (const item of this.items()) {
      const before = snapshot.places.get(item.dataset.motionId ?? "");
      if (before === undefined) {
        item.animate(
          [
            { opacity: 0, transform: "translateY(18px) scale(0.97)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: moveMs,
            delay: Math.min(arrived * staggerMs, mostStaggerMs),
            easing,
            fill: "backwards",
          },
        );
        arrived += 1;
        continue;
      }
      const after = this.place(item);
      const x = before.left - after.left;
      const y = before.top - after.top;
      if (x !== 0 || y !== 0) {
        item.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], {
          duration: moveMs,
          easing,
        });
      }
    }
  }

  override render(): ReactNode {
    const { className, children } = this.props;
    return (
      <div className="relative">
        <ul
          ref={this.list}
          data-slot="motion-grid"
          aria-label={this.props["aria-label"]}
          aria-busy={this.props["aria-busy"]}
          className={cn("grid", className)}
        >
          {children}
        </ul>
        <div ref={this.ghosts} aria-hidden inert className="pointer-events-none absolute inset-0" />
      </div>
    );
  }
}

export { MotionGrid, type MotionGridProps };
