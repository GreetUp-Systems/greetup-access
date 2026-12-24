"use client";

import { useSyncExternalStore } from "react";

import type { City } from "../api/producer";
import { cityCookie, cityCookieText, parseCity } from "./city";

const listeners = new Set<() => void>();
// The same text gives the same object, or the pages would render without an end.
let last: { text: string | undefined; city: City | null } = { text: undefined, city: null };

function read(): City | null {
  const text = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${cityCookie}=`))
    ?.slice(cityCookie.length + 1);
  if (text !== last.text) {
    last = { text, city: parseCity(text) };
  }
  return last.city;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Chooses the site's city, or the whole country with null, on this browser (S31). */
export function chooseSiteCity(city: City | null): void {
  document.cookie = cityCookieText(city, window.location.protocol === "https:");
  listeners.forEach((listener) => listener());
}

/** The site's city. `server` is the one the page was drawn with, when the page reads the cookie. */
export function useSiteCity(server: City | null = null): City | null {
  return useSyncExternalStore(subscribe, read, () => server);
}
