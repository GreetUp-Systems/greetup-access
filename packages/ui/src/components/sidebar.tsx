"use client";

import { ChevronRight, ChevronsUpDown, PanelLeft } from "lucide-react";
import { Slot } from "radix-ui";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { Avatar, AvatarFallback } from "@access/ui/components/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@access/ui/components/tooltip";
import { cn } from "@access/ui/lib/utils";

/**
 * Figma: Barra lateral (282:572) with Item de navegação (280:289), Conta na barra lateral (281:292)
 * and Botão da barra lateral (281:369). The desktop navigation of the producer system: flush with the
 * window's edge and as tall as it, on bg/surface, told from the page by its tone alone (SPEC-015 L10);
 * size/sidebar open or size/sidebar-collapsed with icons only (⌘B), remembered in a cookie. Phones use
 * the Barra de abas instead, so there is no mobile sheet. shadcn/ui Sidebar (collapsible icon), adapted.
 */
const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarState = "expanded" | "collapsed";

interface SidebarContextProps {
  state: SidebarState;
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextProps | null>(null);

function useSidebar(): SidebarContextProps {
  const context = useContext(SidebarContext);
  if (context === null) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return context;
}

type SidebarProviderProps = ComponentProps<"div"> & {
  /** The state read from the cookie on the server, so the first paint already matches it. */
  defaultOpen?: boolean;
};

function SidebarProvider({
  defaultOpen = true,
  className,
  children,
  ...props
}: SidebarProviderProps) {
  const [open, setOpenState] = useState(defaultOpen);

  const setOpen = useCallback((value: boolean) => {
    setOpenState(value);
    document.cookie = `${SIDEBAR_COOKIE_NAME}=${value}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`;
  }, []);

  const toggleSidebar = useCallback(() => setOpen(!open), [open, setOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);

  const value = useMemo<SidebarContextProps>(
    () => ({ state: open ? "expanded" : "collapsed", open, setOpen, toggleSidebar }),
    [open, setOpen, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={value}>
      <div
        data-slot="sidebar-wrapper"
        className={cn("flex min-h-svh w-full", className)}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

function Sidebar({ className, children, ...props }: ComponentProps<"aside">) {
  const { state } = useSidebar();
  return (
    <div
      data-slot="sidebar"
      data-state={state}
      data-collapsible={state === "collapsed" ? "icon" : ""}
      className="group peer hidden md:block"
    >
      {/* Keeps the sidebar's place in the layout. */}
      <div
        data-slot="sidebar-gap"
        className="w-sidebar transition-all duration-(--duration-troca) ease-entrada group-data-[collapsible=icon]:w-sidebar-collapsed motion-reduce:transition-none"
      />
      <aside
        data-slot="sidebar-container"
        className={cn(
          "fixed inset-y-0 left-0 z-10 flex w-sidebar flex-col gap-5 bg-bg-surface p-3 text-text-primary transition-all duration-(--duration-troca) ease-entrada group-data-[collapsible=icon]:w-sidebar-collapsed group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:gap-3 motion-reduce:transition-none",
          className,
        )}
        {...props}
      >
        {children}
      </aside>
    </div>
  );
}

/**
 * Figma: Botão da barra lateral. Open, it closes the sidebar, at the end of the logo's row. Closed, it is
 * a tab that comes out of the same end, always in sight, to open it.
 */
function SidebarTrigger({ className, onClick, ...props }: ComponentProps<"button">) {
  const { open, toggleSidebar } = useSidebar();
  const label = open ? "Recolher barra lateral" : "Abrir barra lateral";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-slot="sidebar-trigger"
          aria-label={label}
          aria-expanded={open}
          className={cn(
            "flex h-control-sm shrink-0 cursor-pointer items-center justify-center rounded-md text-icon-secondary outline-none hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-border-accent focus-visible:outline-solid",
            open
              ? "w-control-sm hover:bg-bg-subtle [&_svg]:size-icon-md"
              : // Easier to reach than it is wide.
                "absolute top-3 left-full w-5 rounded-l-none bg-bg-surface transition-all duration-(--duration-troca) ease-entrada before:absolute before:-inset-1-5 hover:w-6 motion-reduce:transition-none [&_svg]:size-icon-sm",
            className,
          )}
          onClick={(event) => {
            onClick?.(event);
            toggleSidebar();
          }}
          {...props}
        >
          {open ? <PanelLeft aria-hidden /> : <ChevronRight aria-hidden />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

/** The page next to the sidebar. */
function SidebarInset({ className, ...props }: ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn("flex min-w-0 flex-1 flex-col", className)}
      {...props}
    />
  );
}

/** Figma: Topo, the logo and the button that closes the sidebar. */
function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn(
        "flex w-full items-center justify-between group-data-[collapsible=icon]:justify-center",
        className,
      )}
      {...props}
    />
  );
}

/** Figma: Navegação. Takes the free height, so the account stays at the bottom. */
function SidebarContent({ className, ...props }: ComponentProps<"nav">) {
  return (
    <nav
      data-slot="sidebar-content"
      className={cn(
        "flex min-h-0 w-full flex-1 flex-col gap-5 overflow-y-auto group-data-[collapsible=icon]:items-center",
        className,
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn("flex w-full flex-col group-data-[collapsible=icon]:items-center", className)}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn(
        "flex w-full flex-col gap-0-5 group-data-[collapsible=icon]:items-center",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li data-slot="sidebar-menu-item" className={cn("relative w-full", className)} {...props} />
  );
}

type SidebarMenuButtonProps = ComponentProps<"button"> & {
  asChild?: boolean;
  /** Figma: Estado = Selecionado. */
  isActive?: boolean;
  /** Shown beside the icon when the panel is collapsed. */
  tooltip?: string;
};

/**
 * Figma: Item de navegação. Icon, label and an optional count (SidebarMenuBadge); collapsed, the
 * icon alone with a tooltip, the label kept for screen readers. Hover gets bg/subtle; the glass lens
 * slides to the selected one (glass.css), whose icon takes icon/accent.
 */
function SidebarMenuButton({
  asChild = false,
  isActive = false,
  tooltip,
  className,
  ...props
}: SidebarMenuButtonProps) {
  const { state } = useSidebar();
  const Comp = asChild ? Slot.Root : "button";
  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-active={isActive}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group/menu-button flex h-control-sm w-full items-center gap-2-5 rounded-md px-2 text-left type-body-m-strong text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-accent focus-visible:outline-solid [&>span:first-of-type]:flex-1 [&>span:first-of-type]:truncate [&>svg]:size-icon-md [&>svg]:shrink-0",
        "data-[active=true]:bg-bg-subtle data-[active=true]:text-text-primary",
        "group-data-[collapsible=icon]:size-control-sm group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:[&>span:first-of-type]:sr-only group-data-[collapsible=icon]:[&>span:not(:first-of-type)]:hidden",
        className,
      )}
      {...props}
    />
  );
  if (tooltip === undefined) {
    return button;
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right" hidden={state !== "collapsed"}>
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

/** Figma: Contagem. How many an item has, plain at the end of its row. */
function SidebarMenuBadge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="sidebar-menu-badge"
      className={cn(
        "type-body-s text-text-tertiary tabular-nums group-data-[active=true]/menu-button:text-text-secondary",
        className,
      )}
      {...props}
    />
  );
}

type SidebarAccountButtonProps = ComponentProps<"button"> & {
  /** Two letters for the avatar. */
  initials: string;
  name: ReactNode;
  email: ReactNode;
};

/**
 * Figma: Conta na barra lateral. Who is signed in, at the bottom: it opens the account menu, and
 * while it is open (data-state=open) it stays bg/subtle.
 */
function SidebarAccountButton({
  initials,
  name,
  email,
  className,
  ...props
}: SidebarAccountButtonProps) {
  return (
    <button
      type="button"
      data-slot="sidebar-account"
      className={cn(
        "flex w-full cursor-pointer items-center gap-2-5 rounded-md p-2 text-left outline-none hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-border-accent focus-visible:outline-solid data-[state=open]:bg-bg-subtle",
        "group-data-[collapsible=icon]:size-control-sm group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0",
        className,
      )}
      {...props}
    >
      {/* The initials repeat the name, so screen readers hear the name and the e-mail only. */}
      <Avatar aria-hidden className="bg-bg-subtle">
        <AvatarFallback className="text-text-primary">{initials}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:sr-only">
        <span className="truncate type-body-m-strong text-text-primary">{name}</span>
        <span className="truncate type-body-s text-text-tertiary">{email}</span>
      </span>
      <ChevronsUpDown
        aria-hidden
        className="size-icon-sm shrink-0 text-icon-secondary group-data-[collapsible=icon]:hidden"
      />
    </button>
  );
}

export {
  Sidebar,
  SidebarAccountButton,
  type SidebarAccountButtonProps,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  type SidebarMenuButtonProps,
  SidebarMenuItem,
  SidebarProvider,
  type SidebarProviderProps,
  type SidebarState,
  SidebarTrigger,
  useSidebar,
};
