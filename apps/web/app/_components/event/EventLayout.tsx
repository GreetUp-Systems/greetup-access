import { cn } from "@access/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * The event page's columns (600:3351 on the phone, 387:4114 on the desktop): the poster and the
 * texts, and the purchase at the side. The page being opened from the site (EventOpening) has the
 * same ones, so nothing moves when the event arrives.
 */
export function EventLayout({
  poster,
  hasCover,
  aside,
  main = true,
  children,
}: {
  poster: ReactNode;
  hasCover: boolean;
  aside: ReactNode;
  /** Off over a page that already has its own `<main>`. */
  main?: boolean;
  children: ReactNode;
}) {
  const Main = main ? "main" : "div";
  return (
    // The 16 margin stays outside the size/page-content column, so the column is 1200 wide.
    <div className="md:px-4">
      <Main className="mx-auto w-full max-w-page-content pb-10 md:flex md:items-start md:gap-16 md:pt-8 md:pb-20">
        <div className="min-w-0 flex-1">
          {/* On the phone the brand's art goes behind the top bar and under the title; the cover is
              a card between them. */}
          {poster}
          <div
            className={cn(
              "relative flex flex-col gap-6 md:mt-10 md:gap-8",
              hasCover ? "mt-6" : "-mt-12",
            )}
          >
            {children}
          </div>
        </div>
        {aside}
      </Main>
    </div>
  );
}
