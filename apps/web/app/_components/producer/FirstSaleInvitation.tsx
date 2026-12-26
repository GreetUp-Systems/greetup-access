"use client";

import { Button } from "@access/ui/components/button";
import { OpenArches } from "@access/ui/components/open-arches";
import { Check, Link as LinkIcon, Plus } from "lucide-react";
import Link from "next/link";

import type { ProducerEvent } from "../../_lib/api/producer";
import { copyLinkLabels, useCopy } from "../../_lib/copy";
import type { FirstSale } from "../../_lib/producer/dashboard";

const create =
  "Data, local, tipos de ingresso e preço. Quando você publicar, as vendas aparecem aqui.";
const texts: Record<FirstSale, { title: string; description: string }> = {
  first_event: { title: "Crie seu primeiro evento", description: create },
  next_event: { title: "Crie o próximo evento", description: create },
  publish: {
    title: "A primeira venda aparece aqui",
    description: "Publique seu evento para começar a vender.",
  },
  share: {
    title: "A primeira venda aparece aqui",
    description: "Na hora em que o Pix cair. Mande o link do evento para quem você quer ver lá.",
  },
};

/**
 * Figma: Convite of Primeiro evento (299:3865, 299:4266) and Sem vendas ainda (650:12559,
 * 650:12801): in the chart's place until the first sale, the brand's arches around the next thing
 * to do (SPEC-015 L7). Publishing is in the draft beside it, so that one has no button.
 */
export function FirstSaleInvitation({
  kind,
  event,
}: {
  kind: FirstSale;
  /** The event on sale, whose link is copied. */
  event: ProducerEvent | null;
}) {
  const { state: copyState, copy } = useCopy();
  const { title, description } = texts[kind];
  return (
    <div className="relative isolate flex min-h-chart flex-1 flex-col justify-end overflow-hidden pb-8 md:pb-16">
      <OpenArches className="-z-10" />
      <div className="mx-auto flex w-full max-w-search-field flex-col items-center gap-2 text-center md:max-w-empty-text">
        <h2 className="type-heading-h3 text-balance text-text-primary">{title}</h2>
        <p className="type-body-m text-balance text-text-secondary">{description}</p>
        {kind === "share" && event !== null ? (
          <Button
            variant="inverse"
            className="mt-2"
            iconLeft={copyState === "copied" ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
            onClick={() => copy(`${window.location.origin}/e/${event.slug}`)}
          >
            {copyState === "idle" ? "Copiar link do evento" : copyLinkLabels[copyState]}
          </Button>
        ) : kind === "first_event" || kind === "next_event" ? (
          <Button asChild variant="inverse" className="mt-2">
            <Link href="/producer/events/new">
              <Plus aria-hidden />
              Criar evento
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
