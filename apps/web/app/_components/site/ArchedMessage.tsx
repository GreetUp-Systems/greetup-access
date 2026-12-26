import { Button } from "@access/ui/components/button";
import { OpenArches } from "@access/ui/components/open-arches";
import Link from "next/link";

import { siteLinks } from "../../_lib/site/account";

/**
 * The brand's arches around what is missing and, when asked, the way to find an event. Figma: Meus
 * ingressos · Vazio (176:5667, 176:2209), Sem próximos (465:18713, 465:18777) and Anteriores · Vazio
 * (465:18822, 465:18890), and the page that does not exist (SPEC-016 S35).
 */
export function ArchedMessage({
  title,
  description,
  heading: Heading = "h2",
  explore = false,
}: {
  title: string;
  description: string;
  /** The page's own title when there is no other. */
  heading?: "h1" | "h2";
  explore?: boolean;
}) {
  return (
    <div className="relative isolate mt-4 flex min-h-empty-text flex-col justify-end overflow-hidden pb-10 md:mx-auto md:w-feature-art">
      <OpenArches className="-z-10" />
      <div className="mx-auto flex w-full max-w-search-field flex-col items-center gap-2 text-center md:max-w-city-panel">
        <Heading className="type-heading-h3 text-balance text-text-primary">{title}</Heading>
        <p className="type-body-m text-balance text-text-secondary">{description}</p>
        {explore ? (
          <Button asChild variant="inverse" className="mt-2">
            <Link href={siteLinks.explore.href}>Explorar eventos</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
