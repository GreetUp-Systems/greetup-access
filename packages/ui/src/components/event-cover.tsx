import card from "@access/ui/assets/cover-card.svg";
import desktop from "@access/ui/assets/cover-desktop.svg";
import mobile from "@access/ui/assets/cover-mobile.svg";
import thumbnail from "@access/ui/assets/cover-thumbnail.svg";

import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Cartaz, the brand's default cover art (SPEC-014 A2), exported from the event page
 * (138:322 and 140:931). Below md it fills the top of the screen behind the top bar and fades into
 * bg/canvas (Esmaecimento do cartaz: bg/canvas up to glass/clear over the bottom 240 of 380);
 * from md it is the 740 × 440 poster with radius/xl.
 *
 * With `src`, the event's own cover (600:3351 and 387:4114, SPEC-015 E7), cut in the center: below
 * md a 16:9 card with radius/xl inside the 16 margin, under the top bar and without the fade; from
 * md the same poster. Decorative: the page title names the event.
 */
function EventCover({ src, className }: { src?: string | null; className?: string }) {
  if (src !== undefined && src !== null) {
    return (
      <div data-slot="event-cover" aria-hidden className={cn("w-full px-4 md:px-0", className)}>
        <img
          src={src}
          alt=""
          draggable={false}
          className="block aspect-video w-full rounded-xl object-cover md:aspect-37/22"
        />
      </div>
    );
  }

  return (
    <div
      data-slot="event-cover"
      aria-hidden
      className={cn("relative w-full overflow-hidden md:rounded-xl", className)}
    >
      <picture>
        <source media="(width >= 768px)" srcSet={desktop.src} />
        <img
          src={mobile.src}
          alt=""
          draggable={false}
          className="block aspect-18/19 w-full object-cover md:aspect-37/22"
        />
      </picture>
      <div className="absolute inset-0 bg-linear-to-t from-bg-canvas to-glass-clear to-63% md:hidden" />
    </div>
  );
}

/**
 * Figma: Miniatura, the cover art at the size of a row (Revisar pedido 145:1592 and 150:2242),
 * exported from 150:2252. Below md size/thumbnail-s (56), from md size/thumbnail-m (64), with
 * radius/md; the producer's lists use size/control-md (44) through className. With `src`, the
 * event's own cover (16:9) is cut in the center; without it, the brand's art. Decorative, like the
 * cover: the row names the event.
 */
function EventThumbnail({ src, className }: { src?: string | null; className?: string }) {
  return (
    <img
      data-slot="event-thumbnail"
      src={src ?? thumbnail.src}
      alt=""
      aria-hidden
      draggable={false}
      className={cn(
        "block size-thumbnail-s shrink-0 rounded-md object-cover md:size-thumbnail-m",
        className,
      )}
    />
  );
}

/**
 * Figma: Capa of Próximo evento (643:552): the whole 16:9 cover with radius/lg and the rim of the
 * posters (showcase.css); without one, the brand's art. Decorative: the card names the event.
 */
function CoverPoster({ src, className }: { src: string | null; className?: string }) {
  return (
    <span
      aria-hidden
      data-slot="cover-poster"
      className={cn("poster block aspect-video w-full shrink-0 rounded-lg", className)}
    >
      <img src={src ?? card.src} alt="" draggable={false} className="size-full object-cover" />
    </span>
  );
}

/**
 * Figma: Luz da capa. The cover again, out of focus, lighting the top of its card, which has to be
 * positioned, `isolate` and clipped (dashboard.css).
 */
function CoverLight({ src }: { src: string | null }) {
  return (
    <span aria-hidden data-slot="cover-light" className="cover-light">
      <img src={src ?? card.src} alt="" draggable={false} />
    </span>
  );
}

/**
 * Figma: Luz da capa of the Ingresso com canhoto and of the Fita de ingresso: the whole piece takes
 * the colors of its cover, dark enough for the words over it (tickets.css).
 */
function CoverTint({ src }: { src: string | null }) {
  return (
    <span aria-hidden data-slot="cover-tint" className="cover-tint">
      <img src={src ?? card.src} alt="" draggable={false} />
    </span>
  );
}

export { CoverLight, CoverPoster, CoverTint, EventCover, EventThumbnail };
