"use client";

import cardArt from "@access/ui/assets/cover-card.svg";
import { Slot } from "radix-ui";
import type { ComponentProps, Ref } from "react";

import { leanToPointer } from "@access/ui/lib/lean";
import { cn } from "@access/ui/lib/utils";

type ShowcaseCardProps = Omit<ComponentProps<"article">, "title"> & {
  /** Figma: Título. */
  title: string;
  /** The producer's cover (16:9); null shows the brand's art. */
  coverUrl: string | null;
  /** Figma: Dia da semana, Dia and Mês ("Sex", "9", "out"). */
  date: { weekday: string; day: string; month: string };
  /** Figma: Local, "Casa Fluida · São Paulo, SP"; left out when empty. */
  place: string;
  /** Figma: Preço, "R$ 120,00"; null is Estado = Esgotado. */
  price: string | null;
  /** Figma: Formato = Linha below md, and Cartão from it; without it, always Cartão. */
  rowOnPhone?: boolean;
  /** Renders the only child (a link) as the card, which opens as a whole. */
  asChild?: boolean;
  /** The cover is far down the page: the browser may fetch it later. */
  lazy?: boolean;
  posterRef?: Ref<HTMLSpanElement>;
};

/**
 * Figma: Cartão da vitrine (314:38), Formato = Cartão · Linha, Estado = Padrão · Esgotado. The
 * producer's poster with nothing over it, and the date beside the title (SPEC-016 S26): a block in
 * the card, a line above the title in the row. Sold out dims the poster and says so where the price
 * was. The poster leans to the mouse and catches its light (showcase.css).
 */
function ShowcaseCard({
  title,
  coverUrl,
  date,
  place,
  price,
  rowOnPhone = false,
  asChild = false,
  lazy = false,
  posterRef,
  className,
  children,
  onPointerMove,
  ...props
}: ShowcaseCardProps) {
  const Comp = asChild ? Slot.Root : "article";
  const soldOut = price === null;

  return (
    <Comp
      data-slot="showcase-card"
      data-sold-out={soldOut || undefined}
      className={cn(
        "group/showcase flex min-w-0 gap-3 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-border-accent",
        rowOnPhone ? "items-center md:flex-col md:items-stretch" : "flex-col",
        className,
      )}
      onPointerMove={(event) => {
        leanToPointer(event);
        onPointerMove?.(event);
      }}
      {...props}
    >
      <Slot.Slottable>{children}</Slot.Slottable>
      <span
        ref={posterRef}
        data-slot="showcase-poster"
        data-lean
        className={cn(
          "poster block aspect-video shrink-0 poster-lean",
          rowOnPhone ? "w-column-s rounded-md md:w-full md:rounded-lg" : "w-full rounded-lg",
        )}
      >
        <img
          src={coverUrl ?? cardArt.src}
          alt=""
          draggable={false}
          loading={lazy ? "lazy" : undefined}
          decoding="async"
          className={cn("block size-full object-cover", soldOut && "brightness-55 saturate-25")}
        />
      </span>
      <span className="flex min-w-0 flex-1 items-start gap-3">
        <DateBlock date={date} faded={soldOut} className={cn(rowOnPhone && "hidden md:flex")} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {rowOnPhone ? (
            <span className="type-label-s text-text-accent md:hidden">
              {date.weekday}, {date.day} {date.month}
            </span>
          ) : null}
          <h3
            className={cn(
              "type-body-l-strong",
              rowOnPhone ? "truncate" : "line-clamp-2",
              soldOut ? "text-text-secondary" : "text-text-primary",
            )}
          >
            {title}
          </h3>
          {place === "" ? null : (
            <span className="truncate type-body-s text-text-secondary">{place}</span>
          )}
          {soldOut ? (
            <span className="type-body-s text-text-danger">Esgotado</span>
          ) : (
            <span className="flex items-center gap-1 type-body-s text-text-secondary">
              A partir de
              <span className="type-body-m-strong text-text-primary">{price}</span>
            </span>
          )}
        </span>
      </span>
    </Comp>
  );
}

/** Figma: Data, the block beside the title. */
function DateBlock({
  date,
  faded,
  className,
}: {
  date: ShowcaseCardProps["date"];
  faded: boolean;
  className?: string;
}) {
  return (
    <span
      data-slot="date-block"
      className={cn(
        "flex w-12 shrink-0 flex-col items-center rounded-md border border-border-subtle bg-bg-surface pt-1-5 pb-2 type-body-s text-text-secondary",
        className,
      )}
    >
      <span>{date.weekday}</span>
      <span className={cn("type-heading-h4", !faded && "text-text-primary")}>{date.day}</span>
      <span>{date.month}</span>
    </span>
  );
}

export { ShowcaseCard, type ShowcaseCardProps };
