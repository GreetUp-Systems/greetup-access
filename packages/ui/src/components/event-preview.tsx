"use client";

import { Calendar, MapPin } from "lucide-react";
import { type ComponentProps, type ReactNode, useRef } from "react";

import { cn } from "@access/ui/lib/utils";

const arches = [12, 24, 36, 48, 60, 72, 84].map(
  (radius) => `M${80 - radius} 96V66a${radius} ${radius} 0 0 1 ${2 * radius} 0V96`,
);

type EventArtProps = ComponentProps<"span"> & {
  /** The event's cover; without it, the brand's arches. */
  src: string | null;
  /** The category's icon over the arches, once it is chosen. */
  icon?: ReactNode;
};

/**
 * Figma: Arte do evento (675:214), Estado = Vazia · Categoria · Capa. The 16:9 picture of an event
 * that is being created (create-event.css). Decorative: what it stands for is in the fields.
 */
function EventArt({ src, icon, className, children, ...props }: EventArtProps) {
  return (
    <span data-slot="event-art" className={cn("event-art", className)} {...props}>
      {src === null ? (
        <>
          <svg
            aria-hidden
            data-slot="event-art-arches"
            viewBox="0 0 160 90"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
          >
            {arches.map((path) => (
              <path key={path} d={path} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {icon === undefined || icon === null ? null : (
            <span aria-hidden data-slot="event-art-icon">
              {icon}
            </span>
          )}
        </>
      ) : (
        <img
          src={src}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {children}
    </span>
  );
}

/** What was missing and has just been answered: it is born in place of its bone, once. */
function Answer({
  value,
  bone,
  className,
}: {
  value: string | null;
  /** The bone's width. */
  bone: string;
  className?: string;
}) {
  const wasMissing = useRef(value === null);
  if (value === null) {
    wasMissing.current = true;
    return <span className={cn("bone", bone)} />;
  }
  return <span className={cn(wasMissing.current && "born", className)}>{value}</span>;
}

type EventPreviewProps = Omit<ComponentProps<"div">, "children"> & {
  /** Figma: Formato = Cartaz (beside the question, on the desktop) · Fita (over it, on the phone). */
  layout: "poster" | "strip";
  coverUrl: string | null;
  icon?: ReactNode;
  name: string | null;
  when: string | null;
  place: string | null;
  /** The lowest price, and what is said before it ("A partir de"). */
  price: { label: string; value: string } | null;
};

/**
 * Figma: Prévia do evento (675:308). The event taking shape while the producer answers: bones that
 * become the name, the date, the place, the cover and the price. Decorative: a screen reader has all
 * of it in the fields.
 */
function EventPreview({
  layout,
  coverUrl,
  icon,
  name,
  when,
  place,
  price,
  className,
  ...props
}: EventPreviewProps) {
  if (layout === "strip") {
    const detail = [when, place].filter((part) => part !== null).join(" · ");
    return (
      <div
        aria-hidden
        data-slot="event-preview"
        className={cn(
          "flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-surface p-2-5 pr-4",
          className,
        )}
        {...props}
      >
        <EventArt
          src={coverUrl}
          icon={icon}
          data-scene="art"
          className="w-24 shrink-0 rounded-md"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0-5">
          <span className="flex h-6 items-center">
            <Answer
              value={name}
              bone="w-3/4"
              className="truncate type-body-l-strong text-text-primary"
            />
          </span>
          <span className="flex h-5 items-center">
            <Answer
              value={detail === "" ? null : detail}
              bone="w-1/2"
              className="truncate type-body-m text-text-secondary"
            />
          </span>
        </div>
      </div>
    );
  }
  return (
    <div
      aria-hidden
      data-slot="event-preview"
      className={cn(
        "overflow-hidden rounded-xl border border-border-subtle bg-bg-surface shadow-elevation-2",
        className,
      )}
      {...props}
    >
      <EventArt src={coverUrl} icon={icon} data-scene="art" className="w-full" />
      <div className="flex flex-col gap-2-5 p-5">
        <p className="flex min-h-6 items-center type-heading-h3 text-text-primary">
          <Answer value={name} bone="w-2/3" className="min-w-0 wrap-anywhere" />
        </p>
        <p className="flex h-5 items-center gap-2-5 type-body-m text-text-secondary [&_svg]:size-icon-sm [&_svg]:shrink-0 [&_svg]:text-icon-secondary">
          <Calendar />
          <Answer value={when} bone="w-1/2" className="truncate" />
        </p>
        <p className="flex h-5 items-center gap-2-5 type-body-m text-text-secondary [&_svg]:size-icon-sm [&_svg]:shrink-0 [&_svg]:text-icon-secondary">
          <MapPin />
          <Answer value={place} bone="w-3/5" className="truncate" />
        </p>
        <p className="mt-1 flex h-10 items-end justify-between gap-3 border-t border-border-subtle type-body-m text-text-secondary">
          <Answer value={price?.label ?? null} bone="w-1/3 mb-1" />
          <Answer
            value={price?.value ?? null}
            bone="w-1/6 mb-1"
            className="type-body-l-strong text-text-primary tabular-nums"
          />
        </p>
      </div>
    </div>
  );
}

export { Answer, EventArt, EventPreview, type EventPreviewProps };
