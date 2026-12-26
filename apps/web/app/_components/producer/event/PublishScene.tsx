"use client";

import { Button } from "@access/ui/components/button";
import { Dialog, DialogDescription, DialogScene, DialogTitle } from "@access/ui/components/dialog";
import { EventPreview } from "@access/ui/components/event-preview";
import { PublishArch } from "@access/ui/components/publish-arch";
import { useEffect, useRef } from "react";

import type { EventDetail } from "../../../_lib/api/producer-events";
import { draftFromEvent } from "../../../_lib/producer/event-form";
import { previewTexts } from "../../../_lib/producer/event-preview";
import { EventLink, ViewPageButton } from "./Publication";

/**
 * Figma: Evento · Publicando and No ar (683:18611, 683:18637; phone 683:19828, 683:19867), SPEC-015 C11.
 * The whole screen while the event is published: the arch runs behind its poster, and then closes around
 * it while the cover lights the screen, with the link to share. It only closes once it is over.
 */
export function PublishScene({
  event,
  state,
  onClose,
}: {
  event: EventDetail;
  state: "publishing" | "live" | null;
  onClose: () => void;
}) {
  const live = state === "live";
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (live) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [live]);

  return (
    <Dialog open={state !== null} onOpenChange={(open) => (open || !live ? undefined : onClose())}>
      <DialogScene data-live={live || undefined}>
        {event.coverUrl === null ? null : (
          <span aria-hidden className="publish-light">
            <img src={event.coverUrl} alt="" draggable={false} />
          </span>
        )}
        <div className="relative m-auto flex w-full max-w-filter-panel flex-col items-center gap-10 px-4 pt-20 pb-8 text-center">
          <PublishArch className="w-5/6 md:w-dashboard-aside">
            <EventPreview
              layout="poster"
              coverUrl={event.coverUrl}
              {...previewTexts(draftFromEvent(event), event.ticketTypes)}
              className="text-left"
            />
          </PublishArch>
          <div className="flex w-full flex-col items-center gap-4">
            <div className="flex flex-col gap-2">
              <DialogTitle
                ref={titleRef}
                tabIndex={-1}
                key={state}
                className={
                  live
                    ? "rise type-heading-h2 text-balance outline-none md:type-heading-h1"
                    : "type-body-l text-text-secondary"
                }
              >
                {live ? "Seu evento está no ar" : "Publicando"}
              </DialogTitle>
              <DialogDescription className={live ? "rise" : "sr-only"}>
                {live
                  ? "As vendas já estão abertas. Compartilhe o link."
                  : "O evento está indo para o ar."}
              </DialogDescription>
            </div>
            {live ? (
              <div className="rise flex w-full flex-col gap-4">
                <EventLink slug={event.slug} className="bg-bg-surface" />
                <div className="flex gap-2-5">
                  <ViewPageButton slug={event.slug} className="min-w-0 flex-1" />
                  <Button variant="secondary" className="min-w-0 flex-1" onClick={onClose}>
                    Ir para o evento
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </DialogScene>
    </Dialog>
  );
}
