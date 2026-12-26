"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";

import { eventRoute } from "../../../_lib/producer/event-flow";
import { sceneArrived } from "../../../_lib/producer/question-scene";
import { CreateEventScreen } from "./CreateEventScreen";
import { EventDetailsScreen } from "./EventDetailsScreen";
import { EventScreen } from "./EventScreen";

const isServer = typeof window === "undefined";
const useBrowserLayoutEffect = isServer ? () => undefined : useLayoutEffect;

/**
 * Creating an event, its details and its page (SPEC-015 15G): the three routes show this area, which reads
 * the address. So a question gives way to the next at once, and the browser's back and forward, a reload
 * and a link lead to the same screens.
 */
export function EventArea() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const route = eventRoute(pathname);
  const { screen } = route;

  useBrowserLayoutEffect(sceneArrived, [pathname, search]);
  // The address changes without a navigation, which would bring the title.
  useEffect(() => {
    document.title = `${screen === "page" ? "Evento" : "Novo evento"} · Access`;
  }, [screen]);

  if (route.screen === "create") {
    return <CreateEventScreen />;
  }
  return route.screen === "details" ? (
    <EventDetailsScreen key={route.eventId} eventId={route.eventId} />
  ) : (
    <EventScreen key={route.eventId} eventId={route.eventId} />
  );
}
