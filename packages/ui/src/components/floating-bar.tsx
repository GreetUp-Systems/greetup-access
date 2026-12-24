import type { ComponentProps } from "react";

import { GlassLens } from "@access/ui/components/glass";
import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Barra de compra (138:1058), Barra de pagamento (145:1668) and the ready ticket's bar
 * (146:2568): on the phone, a price or a name and its action on glass, floating over the page. Pages
 * leave room at the bottom (h-bar).
 */
function FloatingBar({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="floating-bar"
      className={cn(
        "glass fixed inset-x-4 bottom-4 z-20 flex h-bar items-center gap-3 rounded-xl pr-3 pl-5 md:hidden",
        className,
      )}
      {...props}
    >
      <GlassLens />
      {children}
    </div>
  );
}

export { FloatingBar };
