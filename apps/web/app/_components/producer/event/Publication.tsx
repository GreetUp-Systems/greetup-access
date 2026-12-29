"use client";

import { ArchProgress } from "@access/ui/components/arch-progress";
import { Button } from "@access/ui/components/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@access/ui/components/drawer";
import { GlassLens } from "@access/ui/components/glass";
import { cn } from "@access/ui/lib/utils";
import {
  Check,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Link as LinkIcon,
  type LucideIcon,
  TriangleAlert,
  X,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import type { EventDetail } from "../../../_lib/api/producer-events";
import { copyLinkLabels, useCopy } from "../../../_lib/copy";
import { formatShortPrice } from "../../../_lib/format";
import { participantsHref, publicEventPath } from "../../../_lib/producer/event-flow";
import { soldPercent } from "../../../_lib/producer/events";
import {
  publicationSummary,
  receivingHref,
  type Requirement,
  type RequirementAction,
} from "../../../_lib/producer/publication";
import { formatCount } from "../../../_lib/producer/ticket-types";
import { PartWindow } from "./PartWindow";

/** What solves a requirement: the Recebimento is a link, the rest is on this page. */
export type Solve = (target: Exclude<RequirementAction["target"], { kind: "receiving" }>) => void;

function SolveButton({
  requirement,
  variant,
  size,
  onSolve,
}: {
  requirement: Requirement;
  variant: "secondary" | "inverse";
  size: "s" | "m";
  onSolve: Solve;
}) {
  const { action, title } = requirement;
  if (action === null) {
    return null;
  }
  const { target } = action;
  const label = `${action.label}: ${title}`;
  if (target.kind === "receiving") {
    return (
      <Button asChild variant={variant} size={size}>
        <Link href={receivingHref} aria-label={label}>
          {action.label}
        </Link>
      </Button>
    );
  }
  return (
    <Button variant={variant} size={size} aria-label={label} onClick={() => onSolve(target)}>
      {action.label}
    </Button>
  );
}

const pendingIcons: Record<"waiting" | "missing", { Icon: LucideIcon; tone: string }> = {
  waiting: { Icon: Clock, tone: "text-icon-secondary" },
  missing: { Icon: TriangleAlert, tone: "text-icon-warning" },
};

/** What is missing, each with what solves it (O que falta, 678:334). */
function PendingList({
  id,
  pending,
  onSolve,
}: {
  id?: string | undefined;
  pending: readonly Requirement[];
  onSolve: Solve;
}) {
  return (
    <ul id={id} aria-label="O que falta para publicar" className="flex flex-col gap-3 text-left">
      {pending.map((requirement) => {
        const { Icon, tone } =
          pendingIcons[requirement.state === "waiting" ? "waiting" : "missing"];
        return (
          <li key={requirement.key} className="flex min-h-control-sm items-center gap-3">
            <Icon aria-hidden className={cn("size-icon-md shrink-0", tone)} />
            <div className="flex min-w-0 flex-1 flex-col gap-0-5">
              <p className="type-body-m-strong text-text-primary">{requirement.title}</p>
              {requirement.detail === null ? null : (
                <p className="type-body-s text-text-secondary">{requirement.detail}</p>
              )}
            </div>
            <SolveButton requirement={requirement} variant="secondary" size="s" onSolve={onSolve} />
          </li>
        );
      })}
    </ul>
  );
}

const cardClassName =
  "flex flex-col gap-5 rounded-xl border border-border-subtle bg-bg-surface p-6 text-center";

/**
 * Figma: Publicação (678:410), Estado = Pronto · Faltam itens · Em análise. The arch counts what is ready
 * and the list has only what is missing, with what solves it (SPEC-015 C9).
 */
export function PublicationCard({
  requirements,
  onSolve,
  onPublish,
}: {
  requirements: readonly Requirement[];
  onSolve: Solve;
  onPublish: () => void;
}) {
  const { ready, total, title, pending } = publicationSummary(requirements);
  return (
    <section aria-labelledby="publication-title" className={cardClassName}>
      <ArchProgress
        value={(ready / total) * 100}
        reading={`${ready} de ${total}`}
        caption="itens prontos"
        aria-label="Itens prontos para publicar"
        className="mx-auto"
      />
      <div className="flex flex-col gap-1">
        <h2 id="publication-title" className="type-heading-h4 text-text-primary">
          {title}
        </h2>
        {pending.length > 0 ? null : (
          <p className="type-body-m text-text-secondary">
            O evento entra no site e as vendas abrem na hora.
          </p>
        )}
      </div>
      {pending.length === 0 ? null : (
        <PendingList id="publication-pending" pending={pending} onSolve={onSolve} />
      )}
      <Button
        variant="inverse"
        className="w-full"
        disabled={pending.length > 0}
        aria-describedby={pending.length > 0 ? "publication-pending" : undefined}
        onClick={onPublish}
      >
        Publicar evento
      </Button>
    </section>
  );
}

/** Where the event's bar sits, over the phone's page. */
function Bar({ children }: { children: ReactNode }) {
  return (
    <div
      data-slot="event-bar"
      className="glass fixed inset-x-4 bottom-4 z-20 flex items-center gap-3 rounded-full p-3 md:hidden"
    >
      <GlassLens />
      {children}
    </div>
  );
}

/**
 * Figma: Barra do evento (678:479), on the phone: how much is ready, and the next step, always at hand.
 * Touching what it says opens the whole list of what is missing, in a sheet.
 */
export function PublicationBar({
  requirements,
  onSolve,
  onPublish,
}: {
  requirements: readonly Requirement[];
  onSolve: Solve;
  onPublish: () => void;
}) {
  const { ready, total, title, pending, next } = publicationSummary(requirements);
  const [listed, setListed] = useState(false);
  const words = (
    <>
      <span className="truncate type-body-m-strong text-text-primary">
        {next === null ? "Tudo pronto" : next.short}
      </span>
      <span className="type-body-s text-text-secondary">
        {ready} de {total} itens
      </span>
    </>
  );
  return (
    <Bar>
      <ArchProgress aria-hidden value={(ready / total) * 100} size="s" />
      {pending.length === 0 ? (
        <p className="flex min-w-0 flex-1 flex-col">{words}</p>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          className="flex min-h-control-md min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-sm text-left outline-none focus-visible:outline-2 focus-visible:outline-border-accent focus-visible:outline-solid"
          onClick={() => setListed(true)}
        >
          {words}
        </button>
      )}
      {next === null || next.action === null ? (
        <Button variant="inverse" disabled={next !== null} onClick={onPublish}>
          Publicar
        </Button>
      ) : (
        <SolveButton requirement={next} variant="inverse" size="m" onSolve={onSolve} />
      )}
      <Drawer open={listed} onOpenChange={setListed}>
        <DrawerContent surface="solid" className="md:hidden">
          <DrawerHeader className="pr-2 pb-3">
            <DrawerTitle className="min-w-0 flex-1">{title}</DrawerTitle>
            <DrawerClose asChild>
              <Button variant="ghost" size="icon-m" aria-label="Fechar">
                <X />
              </Button>
            </DrawerClose>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-8">
            <DrawerDescription className="sr-only">O que falta para publicar.</DrawerDescription>
            <PendingList
              pending={pending}
              onSolve={(target) => {
                setListed(false);
                onSolve(target);
              }}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </Bar>
  );
}

/** Figma: Evento · Publicar (683:18397, 683:19669): there is no way back, so it is asked (C10). */
export function ConfirmPublish({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <PartWindow
      open={open}
      onClose={onClose}
      title="Publicar o evento?"
      description="Ele entra no site e as vendas abrem na hora. Depois de publicado, o evento não volta a ser rascunho e os tipos de ingresso não podem mais ser apagados."
      descriptionShown
      action="Publicar evento"
      cancel="Agora não"
      onSubmit={onConfirm}
    />
  );
}

/** The public page's address: shown without the scheme, copied whole (SPEC-015 §6). */
export function publicLink(slug: string): { shown: string; url: string } {
  const path = publicEventPath(slug);
  if (typeof window === "undefined") {
    return { shown: path, url: path };
  }
  return { shown: `${window.location.host}${path}`, url: `${window.location.origin}${path}` };
}

/** The link in its capsule, with "Copiar" (Publicação · Publicado, 678:409; No ar, 683:18637). */
export function EventLink({ slug, className }: { slug: string; className?: string }) {
  const link = publicLink(slug);
  const { state, copy } = useCopy();
  return (
    <div
      className={cn(
        "flex h-control-md items-center gap-2 rounded-full bg-bg-subtle pr-1 pl-4",
        className,
      )}
    >
      <LinkIcon aria-hidden className="size-icon-sm shrink-0 text-icon-secondary" />
      <span className="min-w-0 flex-1 truncate text-left type-body-m text-text-primary">
        {link.shown}
      </span>
      <Button
        variant="inverse"
        size="s"
        aria-label={copyLinkLabels[state]}
        iconLeft={state === "copied" ? <Check /> : <Copy />}
        onClick={() => copy(link.url)}
      >
        {state === "copied" ? "Copiado" : "Copiar"}
      </Button>
      <span role="status" className="sr-only">
        {state === "idle" ? "" : copyLinkLabels[state]}
      </span>
    </div>
  );
}

export function ViewPageButton({ slug, className }: { slug: string; className?: string }) {
  return (
    <Button asChild variant="secondary" {...(className === undefined ? {} : { className })}>
      <a href={publicEventPath(slug)} target="_blank" rel="noreferrer">
        Ver página
        <ExternalLink aria-hidden />
      </a>
    </Button>
  );
}

export interface Sales {
  soldTickets: number;
  salesCents: number;
}

/** Figma: Publicação, Estado = Publicado (678:409): the arch now counts what was sold. */
export function SalesCard({
  event,
  sales,
  sharing,
}: {
  event: EventDetail;
  sales: Sales;
  /** The link and "Ver página" on the card; the phone has them in the bar. */
  sharing: boolean;
}) {
  const percent = soldPercent({ soldTickets: sales.soldTickets, capacity: event.capacity });
  return (
    <section aria-label="Vendas" className={cardClassName}>
      <ArchProgress
        value={percent}
        reading={`${percent}%`}
        caption={`${formatCount(sales.soldTickets)} de ${formatCount(event.capacity)}`}
        aria-label="Vendidos"
        className="mx-auto"
      />
      <dl className="flex gap-3">
        {[
          ["Vendidos", formatCount(sales.soldTickets)],
          ["Receita", formatShortPrice(sales.salesCents)],
        ].map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-1 flex-col gap-0-5">
            <dt className="type-body-s text-text-secondary">{label}</dt>
            <dd className="type-body-l-strong text-text-primary tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Link
        href={participantsHref(event.id)}
        className="group flex min-h-control-lg items-center gap-3 border-t border-border-subtle pt-4 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-border-accent"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="type-body-m-strong text-text-primary group-hover:text-text-accent">
            Participantes
          </span>
          <span className="type-body-s text-text-secondary">Veja quem vai e exporte a lista</span>
        </span>
        <ChevronRight aria-hidden className="size-icon-md shrink-0 text-icon-secondary" />
      </Link>
      {sharing ? (
        <>
          <EventLink slug={event.slug} />
          <ViewPageButton slug={event.slug} className="w-full" />
        </>
      ) : null}
    </section>
  );
}

/** Barra do evento, Estado = Publicado (678:478). */
export function PublishedBar({ slug }: { slug: string }) {
  const { state, copy } = useCopy();
  return (
    <Bar>
      <ViewPageButton slug={slug} className="min-w-0 flex-1" />
      <Button
        variant="inverse"
        className="min-w-0 flex-1"
        iconLeft={state === "copied" ? <Check /> : <Copy />}
        onClick={() => copy(publicLink(slug).url)}
      >
        {copyLinkLabels[state]}
      </Button>
    </Bar>
  );
}
