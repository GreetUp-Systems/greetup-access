"use client";

import {
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefCallback,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  deckDistance,
  deckIndex,
  deckRelease,
  deckTarget,
  springAtRest,
  type SpringState,
  springStep,
} from "@access/ui/lib/deck";
import { leanToPointer } from "@access/ui/lib/lean";
import { motionAllowed } from "@access/ui/lib/motion";
import { cn } from "@access/ui/lib/utils";

/** A poster's place by its distance from the front: leaving to the left, or waiting behind. */
function posterStyle(distance: number): CSSProperties {
  if (distance < 0) {
    return {
      transform: `translate3d(${distance * 112}%, 0, 0) rotate(${distance * 5}deg)`,
      transformOrigin: "50% 60%",
      opacity: Math.max(0, 1 + distance * 1.1),
      zIndex: 20,
      filter: "none",
    };
  }
  return {
    // --deck-step is how much of each waiting poster shows (showcase.css).
    transform: `translate3d(calc(var(--deck-step) * ${Math.min(distance, 2.2)}), 0, 0) scale(${1 - Math.min(distance, 3) * 0.08})`,
    transformOrigin: "100% 50%",
    opacity: distance > 2 ? Math.max(0, 3 - distance) : 1,
    zIndex: 10 - Math.round(distance * 2),
    filter: distance === 0 ? "none" : `brightness(${1 - Math.min(distance, 3) * 0.24})`,
  };
}

function lightStyle(distance: number, count: number): CSSProperties {
  const away = Math.min(Math.abs(distance), Math.abs(distance - count));
  const opacity = Math.max(0, 1 - away);
  // A hidden light is not blurred for nothing.
  return { opacity, visibility: opacity === 0 ? "hidden" : "visible" };
}

function apply(element: HTMLElement | null | undefined, style: CSSProperties): void {
  if (element) {
    for (const [name, value] of Object.entries(style)) {
      element.style[name as "opacity"] = String(value);
    }
  }
}

export interface PosterDeckState {
  count: number;
  /** The poster it opened with. */
  start: number;
  /** The poster in front. */
  index: number;
  goTo: (index: number) => void;
  next: () => void;
  previous: () => void;
  /** Holds the deck to a hand: `position` is where it left it, in posters. */
  hold: () => number;
  drag: (position: number) => void;
  release: (start: number, velocity: number) => void;
  posterRef: (index: number) => RefCallback<HTMLElement>;
  lightRef: (index: number) => RefCallback<HTMLElement>;
}

/**
 * The deck of posters and where it is: one position moves the posters and the lights of the page
 * together, straight on the elements, so a drag renders nothing. The spring takes it to a poster;
 * with less motion it is just there.
 */
export function usePosterDeck(count: number, startIndex = 0): PosterDeckState {
  const [start] = useState(startIndex);
  const [index, setIndex] = useState(start);
  const posters = useRef<Array<HTMLElement | null>>([]);
  const lights = useRef<Array<HTMLElement | null>>([]);
  const spring = useRef<SpringState>({ value: start, velocity: 0 });
  const target = useRef(start);
  const frame = useRef(0);

  const draw = useCallback(() => {
    const position = spring.current.value;
    for (let at = 0; at < count; at += 1) {
      const distance = deckDistance(at, position, count);
      apply(posters.current[at], posterStyle(distance));
      apply(lights.current[at], lightStyle(distance, count));
    }
    setIndex(deckIndex(position, count));
  }, [count]);

  const settle = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (!motionAllowed()) {
      spring.current = { value: target.current, velocity: 0 };
      draw();
      return;
    }
    let last: number | null = null;
    frame.current = requestAnimationFrame(function step(now) {
      const seconds = last === null ? 1 / 60 : (now - last) / 1000;
      last = now;
      spring.current = springStep(spring.current, target.current, seconds);
      if (springAtRest(spring.current, target.current)) {
        spring.current = { value: target.current, velocity: 0 };
        draw();
        return;
      }
      draw();
      frame.current = requestAnimationFrame(step);
    });
  }, [draw]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return useMemo<PosterDeckState>(() => {
    const move = (steps: number): void => {
      target.current = Math.round(target.current) + steps;
      settle();
    };
    return {
      count,
      start,
      index,
      goTo: (to) => {
        target.current = deckTarget(target.current, to, count);
        settle();
      },
      next: () => move(1),
      previous: () => move(-1),
      hold: () => {
        cancelAnimationFrame(frame.current);
        return spring.current.value;
      },
      drag: (position) => {
        spring.current = { value: position, velocity: 0 };
        draw();
      },
      release: (start, velocity) => {
        target.current = deckRelease(start, spring.current.value, velocity);
        spring.current = { ...spring.current, velocity };
        settle();
      },
      posterRef: (at) => (element) => {
        posters.current[at] = element;
      },
      lightRef: (at) => (element) => {
        lights.current[at] = element;
      },
    };
  }, [count, start, index, draw, settle]);
}

/** A drag shorter than this, in CSS pixels, is a click. */
const clickSlop = 6;

/**
 * Figma: Destaque da vitrine (315:120), the posters. The front one is whole and clean; the next two
 * show behind its right edge. It follows the hand and settles with a spring; the arrow keys go
 * through it and Enter opens the front one, like a click. SPEC-016 S29.
 */
function PosterDeck({
  deck,
  posters,
  onOpen,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  deck: PosterDeckState;
  posters: ReadonlyArray<{ id: string; src: string; alt: string }>;
  /** With the poster's element, for the page that opens from it. */
  onOpen: (index: number, poster: HTMLElement) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const hand = useRef<{
    id: number;
    start: number;
    from: number;
    lastX: number;
    lastAt: number;
    speed: number;
    moved: number;
  } | null>(null);

  const open = (): void => {
    const poster = root.current?.querySelector<HTMLElement>(`[data-poster="${deck.index}"]`);
    if (poster) {
      onOpen(deck.index, poster);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    hand.current = {
      id: event.pointerId,
      start: event.clientX,
      from: deck.hold(),
      lastX: event.clientX,
      lastAt: event.timeStamp,
      speed: 0,
      moved: 0,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const held = hand.current;
    if (held === null || held.id !== event.pointerId) {
      leanToPointer(event);
      return;
    }
    const distance = event.clientX - held.start;
    held.moved = Math.max(held.moved, Math.abs(distance));
    if (event.timeStamp > held.lastAt) {
      held.speed = (event.clientX - held.lastX) / (event.timeStamp - held.lastAt);
    }
    held.lastX = event.clientX;
    held.lastAt = event.timeStamp;
    if (deck.count > 1) {
      deck.drag(held.from - distance / event.currentTarget.clientWidth);
    }
  };

  const letGo = (event: PointerEvent<HTMLDivElement>, cancelled: boolean): void => {
    const held = hand.current;
    if (held === null || held.id !== event.pointerId) {
      return;
    }
    hand.current = null;
    const click = held.moved < clickSlop;
    const still = cancelled || click || event.timeStamp - held.lastAt > 80;
    const width = event.currentTarget.clientWidth;
    deck.release(held.from, still ? 0 : (-held.speed * 1000) / width);
    if (click && !cancelled) {
      open();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const keys: Record<string, () => void> = {
      ArrowRight: deck.next,
      ArrowLeft: deck.previous,
      Enter: open,
    };
    const act = keys[event.key];
    if (act !== undefined) {
      event.preventDefault();
      act();
    }
  };

  return (
    <div
      ref={root}
      data-slot="poster-deck"
      role="group"
      aria-roledescription="carrossel"
      tabIndex={0}
      className={cn(
        "relative aspect-video cursor-grab touch-pan-y rounded-xl outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-border-accent active:cursor-grabbing",
        className,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => letGo(event, false)}
      onPointerCancel={(event) => letGo(event, true)}
      onKeyDown={onKeyDown}
      {...props}
    >
      {posters.map((poster, at) => (
        <div
          key={poster.id}
          ref={deck.posterRef(at)}
          data-poster={at}
          data-lean={at === deck.index || undefined}
          aria-hidden={at !== deck.index}
          className="poster absolute inset-0 rounded-xl shadow-elevation-2 will-change-transform hover:after:opacity-100"
          style={posterStyle(deckDistance(at, deck.start, posters.length))}
        >
          <img
            src={poster.src}
            alt={poster.alt}
            draggable={false}
            className="pointer-events-none block size-full object-cover"
          />
        </div>
      ))}
    </div>
  );
}

/** The light of the page: the covers out of focus, mixed as the deck moves (showcase.css). */
function PosterLight({
  deck,
  covers,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  deck: PosterDeckState;
  covers: readonly string[];
}) {
  return (
    <div aria-hidden data-slot="poster-light" className={cn("page-light", className)} {...props}>
      {covers.map((cover, at) => (
        <img
          key={cover}
          ref={deck.lightRef(at)}
          src={cover}
          alt=""
          style={lightStyle(deckDistance(at, deck.start, covers.length), covers.length)}
        />
      ))}
    </div>
  );
}

/**
 * Figma: Ponto de paginação (480:10), one button per poster, each in a 44 tall target; `labels` are
 * the events.
 */
function PosterDeckDots({
  deck,
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  deck: PosterDeckState;
  labels: readonly string[];
}) {
  return (
    <div data-slot="poster-deck-dots" className={cn("flex", className)} {...props}>
      {labels.map((label, at) => (
        <button
          key={label + at}
          type="button"
          aria-label={label}
          aria-current={at === deck.index || undefined}
          onClick={() => deck.goTo(at)}
          className="group/dot flex h-control-md cursor-pointer items-center rounded-full px-1-5 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
        >
          <span className="block h-dot w-dot rounded-full bg-text-tertiary transition-all duration-(--duration-entrada) ease-entrada group-aria-current/dot:w-dot-active group-aria-current/dot:bg-text-primary motion-reduce:transition-none" />
        </button>
      ))}
    </div>
  );
}

export { PosterDeck, PosterDeckDots, PosterLight };
