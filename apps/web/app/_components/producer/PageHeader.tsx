"use client";

import { Avatar, AvatarFallback } from "@access/ui/components/avatar";
import { Button } from "@access/ui/components/button";
import { cn } from "@access/ui/lib/utils";
import type { ReactNode } from "react";

import { initials } from "../../_lib/producer/navigation";
import { useProducer } from "./ProducerContext";

interface PageHeaderProps {
  title: string;
  /** Under the title, Body/M in text/tertiary; Entrada says it all in its card. */
  description?: string;
  /** The phone's description, when the screen has a shorter one (the Painel). */
  mobileDescription?: string;
  /**
   * The Painel: a greeting, in a size that leaves room on the phone for the round button of its
   * action, beside the avatar.
   */
  mobileAction?: ReactNode;
  /**
   * Figma: the page's actions: beside the title on the desktop; on the phone in a row below it,
   * one at each end when there are two.
   */
  actions?: ReactNode;
}

/** The desktop text, with the phone's in its place below md when the screen has one. */
function Responsive({ text, mobile }: { text: string; mobile: string | undefined }) {
  if (mobile === undefined) {
    return text;
  }
  return (
    <>
      <span className="md:hidden">{mobile}</span>
      <span className="hidden md:inline">{text}</span>
    </>
  );
}

/**
 * The top of a section's root page (Eventos, 307:2983 and 307:3341; Painel, 284:1571 and
 * 291:2431): Heading/H1 and its description; on the phone the avatar beside them opens the account
 * sheet (SPEC-015 N2).
 */
export function PageHeader({
  title,
  description,
  mobileDescription,
  mobileAction,
  actions,
}: PageHeaderProps) {
  const { producer, openAccount } = useProducer();
  const greeting = mobileAction !== undefined;
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-center md:gap-3">
      <div className="flex items-center gap-2 md:flex-1">
        <div className="flex min-w-0 flex-1 flex-col gap-0-5 md:gap-1">
          <h1
            className={cn(
              "text-text-primary",
              greeting ? "type-heading-h3 md:type-heading-h1" : "type-heading-h1",
            )}
          >
            {title}
          </h1>
          {description === undefined ? null : (
            <p
              className={cn("type-body-m", greeting ? "text-text-secondary" : "text-text-tertiary")}
            >
              <Responsive text={description} mobile={mobileDescription} />
            </p>
          )}
        </div>
        {mobileAction}
        <Button
          variant="ghost"
          size="icon-m"
          aria-label="Conta"
          onClick={openAccount}
          className="md:hidden"
        >
          <Avatar aria-hidden>
            <AvatarFallback>{initials(producer.displayName)}</AvatarFallback>
          </Avatar>
        </Button>
      </div>
      {actions === undefined ? null : (
        <div
          className={cn(
            "flex items-center justify-between gap-2 md:justify-start",
            greeting && "hidden md:flex",
          )}
        >
          {actions}
        </div>
      )}
    </header>
  );
}
