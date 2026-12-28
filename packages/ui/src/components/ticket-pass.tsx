"use client";

import { Calendar, MapPin } from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";

import { CoverPoster, CoverTint } from "@access/ui/components/event-cover";
import { cn } from "@access/ui/lib/utils";

const isServer = typeof window === "undefined";
const useBrowserLayoutEffect = isServer ? () => undefined : useLayoutEffect;

/**
 * The opened ticket's stub grows with the holder's name (tickets.css), and the tear and the notches are
 * cut where it starts: the piece learns its height before it is painted.
 */
function useStubHeight(
  piece: RefObject<HTMLElement | null>,
  stub: RefObject<HTMLElement | null>,
  open: boolean,
): void {
  useBrowserLayoutEffect(() => {
    const [article, element] = [piece.current, stub.current];
    if (!open || article === null || element === null) {
      return;
    }
    const measure = (): void => {
      if (element.offsetHeight > 0) {
        article.style.setProperty("--stub", `${element.offsetHeight}px`);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      article.style.removeProperty("--stub");
    };
  }, [piece, stub, open]);
}

/** Figma: Quando. How far the event is: ahead, today or happening, over, or cancelled. */
type TicketMoment = "ahead" | "live" | "past" | "cancelled";

const moments: Record<TicketMoment, string> = {
  ahead: "text-text-primary",
  live: "text-glass-accent",
  past: "text-text-secondary",
  cancelled: "text-text-danger",
};

type TicketPassProps = Omit<ComponentProps<"article">, "title"> & {
  /**
   * Figma: Formato. `card` is the next event of Meus ingressos, lying down on the desktop (Celular ·
   * Desktop); `open` is the ticket with its QR code (Aberto celular · Aberto desktop).
   */
  layout: "card" | "open";
  moment: TicketMoment;
  /** "Em 6 dias", "Hoje, começa em 3 h 20 min", "Já aconteceu". */
  when: ReactNode;
  coverUrl: string | null;
  title: ReactNode;
  date: ReactNode;
  place: ReactNode | null;
  /** Figma: Canhoto, past the tear. */
  stub: ReactNode;
};

/**
 * Figma: Ingresso com canhoto (660:652). An event as a ticket: the whole cover, its colors over the
 * whole piece, and a stub past the tear, with the notches cut out of it (tickets.css). A past event's
 * cover is dimmed; a cancelled one has the danger outline. `children` goes over it, for the link that
 * opens the card as a whole.
 */
function TicketPass({
  layout,
  moment,
  when,
  coverUrl,
  title,
  date,
  place,
  stub,
  className,
  children,
  ...props
}: TicketPassProps) {
  const card = layout === "card";
  const pieceRef = useRef<HTMLElement>(null);
  const stubRef = useRef<HTMLDivElement>(null);
  useStubHeight(pieceRef, stubRef, !card);
  return (
    <div data-slot="ticket-pass" className={cn("ticket-pass-shadow", className)}>
      <article
        ref={pieceRef}
        data-layout={layout}
        data-moment={moment}
        className="ticket-pass text-text-primary"
        {...props}
      >
        <CoverTint src={coverUrl} />
        <div className={cn("p-2-5 pb-0", card && "md:p-3 md:pr-0")}>
          <CoverPoster
            src={coverUrl}
            className={cn(card && "md:h-full", moment === "past" && "cover-past")}
          />
        </div>
        <div
          className={cn(
            "flex min-w-0 flex-col gap-1-5 px-5 pt-4 pb-5",
            card && "md:justify-center md:gap-2-5 md:px-6 md:py-6",
          )}
        >
          <p
            className={cn(
              "flex items-center gap-2 type-body-m-strong",
              card && "md:type-body-l-strong",
              moments[moment],
            )}
          >
            {moment === "live" ? <span aria-hidden className="live-dot" /> : null}
            {when}
          </p>
          {title}
          <div
            className={cn(
              "flex flex-col gap-1-5 type-body-m text-text-secondary [&_svg]:size-icon-sm [&_svg]:shrink-0 [&_svg]:text-icon-secondary",
              card && "md:gap-2 md:type-body-l md:[&_svg]:size-icon-md",
            )}
          >
            <p className="flex items-center gap-2">
              <Calendar aria-hidden />
              {date}
            </p>
            {place === null ? null : (
              <p className="flex items-center gap-2">
                <MapPin aria-hidden />
                <span className="min-w-0 truncate">{place}</span>
              </p>
            )}
          </div>
        </div>
        <div ref={stubRef} className="ticket-stub">
          {stub}
        </div>
        <span aria-hidden className="ticket-tear" />
        {children}
      </article>
    </div>
  );
}

export { type TicketMoment, TicketPass, type TicketPassProps };
