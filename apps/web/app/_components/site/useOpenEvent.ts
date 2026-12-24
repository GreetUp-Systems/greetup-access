"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { ListedEvent } from "../../_lib/api/listing";
import { launchPoster, rememberOpened } from "../../_lib/site/poster-flight";
import type { OpenEvent } from "./EventTile";

/**
 * Opens an event over the list at once, while its page comes from the server (SPEC-016 S30). The
 * link that was touched does the navigation; `cancel` gives it up.
 */
export function useOpenEvent(): {
  opening: ListedEvent | null;
  open: OpenEvent;
  cancel: () => void;
} {
  const router = useRouter();
  const [opening, setOpening] = useState<ListedEvent | null>(null);

  const open = useCallback<OpenEvent>((event, poster, origin) => {
    rememberOpened(event.slug, origin);
    launchPoster(event.slug, poster);
    setOpening(event);
  }, []);

  const cancel = useCallback(() => {
    setOpening(null);
    // Another navigation, to where the person already is, takes the place of the one on its way.
    router.replace(`${window.location.pathname}${window.location.search}`, { scroll: false });
  }, [router]);

  // The browser's own back button, before the page arrives.
  useEffect(() => {
    const close = (): void => setOpening(null);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, []);

  return { opening, open, cancel };
}
