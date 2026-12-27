"use client";

import {
  CalendarFill,
  LayoutGridFill,
  QrCodeFill,
  WalletFill,
} from "@access/ui/components/fill-icons";
import { Logo } from "@access/ui/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@access/ui/components/sidebar";
import { TabBar, TabBarItem } from "@access/ui/components/tab-bar";
import { Calendar, LayoutGrid, type LucideIcon, QrCode, Wallet } from "lucide-react";
import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";

import { activeSection, producerNav, type ProducerSection } from "../../_lib/producer/navigation";

/** The sidebar's icons; the item on the screen shows its filled one, as in the Barra de abas. */
const sidebarIcons: Record<ProducerSection, LucideIcon> = {
  dashboard: LayoutGrid,
  events: Calendar,
  entry: QrCode,
  receiving: Wallet,
};

// The Barra de abas always shows the filled icons, colored by the tab's state.
const filledIcons: Record<ProducerSection, ComponentType<SVGProps<SVGSVGElement>>> = {
  dashboard: LayoutGridFill,
  events: CalendarFill,
  entry: QrCodeFill,
  receiving: WalletFill,
};

function SidebarLogo() {
  const { state } = useSidebar();
  return (
    <div className="flex h-control-sm items-center pl-2 group-data-[collapsible=icon]:pl-0">
      {state === "collapsed" ? <Logo format="symbol" height={24} /> : <Logo height={24} />}
    </div>
  );
}

interface ProducerSidebarProps {
  pathname: string;
  /** Figma: Contagem beside Eventos, what is on sale plus the drafts; null while loading. */
  eventCount: number | null;
  /** The account at the bottom, with its menu. */
  account: ReactNode;
}

/**
 * Figma: Barra lateral (282:572) on the desktop screens of the page "App": the logo at the top,
 * Painel, Eventos, Entrada and Recebimento, and the account at the bottom; the button beside the logo closes
 * it to the icons (⌘B) and a tab on its edge opens it, remembered in a cookie (SPEC-015 N2, L10).
 */
export function ProducerSidebar({ pathname, eventCount, account }: ProducerSidebarProps) {
  const current = activeSection(pathname);
  return (
    <Sidebar aria-label="Sistema do produtor">
      <SidebarHeader>
        <SidebarLogo />
        <SidebarTrigger />
      </SidebarHeader>
      <SidebarContent aria-label="Navegação">
        <SidebarMenu>
          {producerNav.map((item) => {
            const isActive = current === item.section;
            const Icon = (isActive ? filledIcons : sidebarIcons)[item.section];
            return (
              <SidebarMenuItem key={item.section}>
                <SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
                  <Link href={item.href}>
                    <Icon aria-hidden />
                    <span>{item.label}</span>
                    {item.section === "events" && eventCount !== null && eventCount > 0 ? (
                      <SidebarMenuBadge>{eventCount}</SidebarMenuBadge>
                    ) : null}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>{account}</SidebarFooter>
    </Sidebar>
  );
}

/** Figma: Barra de abas (73:376) with Painel, Eventos, Entrada and Recebimento, on the phone. */
export function ProducerTabBar({ pathname }: { pathname: string }) {
  const current = activeSection(pathname);
  return (
    <TabBar aria-label="Navegação">
      {producerNav.map((item) => {
        const Icon = filledIcons[item.section];
        return (
          <TabBarItem key={item.section} asChild selected={current === item.section}>
            <Link href={item.href}>
              <Icon />
              <span>{item.label}</span>
            </Link>
          </TabBarItem>
        );
      })}
    </TabBar>
  );
}
