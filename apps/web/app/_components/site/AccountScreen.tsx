"use client";

import { Avatar, AvatarFallback } from "@access/ui/components/avatar";
import { OpenArches } from "@access/ui/components/open-arches";
import { Skeleton } from "@access/ui/components/skeleton";
import { cn } from "@access/ui/lib/utils";
import { ChevronRight, LayoutGrid, LogOut, type LucideIcon, Ticket, Wallet } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { listTickets } from "../../_lib/api/tickets";
import { useSession } from "../../_lib/session";
import { accountInitials, siteLinks } from "../../_lib/site/account";
import { upcomingCount } from "../../_lib/site/tickets";
import { TextSkeleton } from "../TextSkeleton";
import { useBuyerArea } from "./BuyerShell";

/** How many tickets are ahead, read once; null until then, and for good if the read fails (S34). */
function useUpcomingTickets(signedIn: boolean): number | null {
  const { getToken } = useSession();
  const [count, setCount] = useState<number | null>(null);
  // Privy's token function changes identity on every render: read it by ref (as in useSiteAccount).
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const { tickets } = await listTickets(await tokenRef.current(), controller.signal);
        setCount(upcomingCount(tickets, new Date()));
      } catch {
        // The row says nothing: the tickets themselves explain a failure.
      }
    })();
    return () => controller.abort();
  }, [signedIn]);

  return count;
}

/**
 * Figma: Conta (SPEC-016 S34): Desktop 300:4244 and, for who also produces, 370:13566; Mobile 300:4512
 * and 391:4135. A short list, the same on every screen: who is signed in, their tickets, the way to
 * sell or to the dashboard, and "Sair". Until the session and the producer read answer, what depends
 * on them is an esqueleto.
 */
export function AccountScreen() {
  const { account, signOut } = useBuyerArea();
  const member = account.kind === "member" ? account : null;
  const count = useUpcomingTickets(member !== null);
  if (account.kind === "visitor") {
    return null;
  }
  const profile = member?.profile ?? "loading";

  return (
    <div className="mx-auto flex w-full max-w-account-list flex-col gap-4">
      <h1 className="type-heading-h1 text-text-primary md:mb-2">Conta</h1>

      <div className="relative isolate flex items-center gap-4 overflow-hidden rounded-xl border border-border-subtle bg-bg-surface px-5 py-6">
        <span aria-hidden className="account-arches">
          <OpenArches />
        </span>
        {member === null || profile === "loading" ? (
          <Skeleton className="size-avatar-l shrink-0 rounded-full" />
        ) : (
          <Avatar size="l" aria-hidden>
            <AvatarFallback>{accountInitials(member.email, profile)}</AvatarFallback>
          </Avatar>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0-5">
          {member === null ? (
            <TextSkeleton text="voce@email.com" type="type-body-l-strong" />
          ) : (
            <span className="type-body-l-strong wrap-anywhere text-text-primary">
              <Email>{member.email}</Email>
            </span>
          )}
          <span className="type-body-m text-text-secondary">
            Você entra com um código enviado para este e-mail.
          </span>
        </div>
      </div>

      <Rows>
        <AccountRow icon={Ticket} title={siteLinks.tickets.label} href={siteLinks.tickets.href}>
          {count === null || count === 0 ? null : (
            <span className="type-body-m text-text-secondary">
              {count}
              <span className="sr-only"> {count === 1 ? "ingresso" : "ingressos"}</span>
            </span>
          )}
        </AccountRow>
        {profile === "loading" ? (
          <li aria-hidden className="flex items-center gap-3 px-4 py-2-5">
            <Skeleton className="size-control-sm rounded-md" />
            <span className="flex flex-col gap-1">
              <TextSkeleton text="Vender ingressos" type="type-body-l-strong" height="h-5" />
              <TextSkeleton
                text="Monte um evento e venda por Pix"
                type="type-body-s"
                height="h-4"
              />
            </span>
          </li>
        ) : profile === "buyer" ? (
          <AccountRow
            icon={Wallet}
            title={siteLinks.sell.label}
            detail="Monte um evento e venda por Pix"
            href={siteLinks.sell.href}
          />
        ) : (
          <AccountRow
            icon={LayoutGrid}
            title={siteLinks.dashboard.label}
            detail={profile.producerName}
            href={siteLinks.dashboard.href}
          />
        )}
      </Rows>

      <Rows>
        <li>
          <button type="button" onClick={signOut} className={cn(rowClasses, "text-text-danger")}>
            <RowIcon icon={LogOut} className="bg-bg-danger-subtle text-icon-danger" />
            <span className="type-body-l-strong">Sair</span>
          </button>
        </li>
      </Rows>
    </div>
  );
}

/** A long e-mail breaks before the "@", and inside a part only when that part does not fit. */
function Email({ children }: { children: string }) {
  const at = children.lastIndexOf("@");
  return (
    <>
      {children.slice(0, at)}
      <wbr />
      {children.slice(at)}
    </>
  );
}

const rowClasses =
  "flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-2-5 text-left transition-colors outline-none hover:bg-bg-subtle focus-visible:inset-ring-2 focus-visible:inset-ring-border-accent";

function Rows({ children }: { children: ReactNode }) {
  return (
    <ul className="flex flex-col divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle bg-bg-surface *:first:*:rounded-t-xl *:last:*:rounded-b-xl">
      {children}
    </ul>
  );
}

function RowIcon({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-control-sm shrink-0 items-center justify-center rounded-md",
        className,
      )}
    >
      <Icon className="size-icon-md" />
    </span>
  );
}

/** Figma: a row of the Grupo: the icon in its tile, the title and its detail, what it holds. */
function AccountRow({
  icon,
  title,
  detail,
  href,
  children,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  href: string;
  children?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className={rowClasses}>
        <RowIcon icon={icon} className="bg-bg-subtle text-icon-accent" />
        <span className="flex min-w-0 flex-1 flex-col gap-0-5">
          <span className="truncate type-body-l-strong text-text-primary">{title}</span>
          {detail === undefined ? null : (
            <span className="truncate type-body-s text-text-secondary">{detail}</span>
          )}
        </span>
        {children}
        <ChevronRight aria-hidden className="size-icon-md shrink-0 text-icon-secondary" />
      </Link>
    </li>
  );
}
