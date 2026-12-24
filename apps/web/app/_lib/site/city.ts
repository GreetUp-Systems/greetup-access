import type { City } from "../api/producer";

// The city chosen on the site (SPEC-016 S31), remembered by the browser in a cookie so the server
// already draws the page in it. Only what the page shows: the IBGE code, the name and the state.

export const cityCookie = "access_city";
const maxAgeSeconds = 365 * 24 * 60 * 60;

export function siteCityLabel(city: City | null): string {
  return city === null ? "Todo o Brasil" : `${city.name}, ${city.uf}`;
}

/** The value of the cookie, "3550308.SP.S%C3%A3o%20Paulo"; anything else is no city. */
export function parseCity(value: string | undefined): City | null {
  const match = /^([1-9]\d{6})\.([A-Z]{2})\.(.{1,120})$/.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const [, code = "", uf = "", encoded = ""] = match;
  try {
    const name = decodeURIComponent(encoded);
    return { code: Number(code), name, uf };
  } catch {
    return null;
  }
}

/** The text for `document.cookie`; without a city, it takes the cookie out. */
export function cityCookieText(city: City | null, secure: boolean): string {
  const value = city === null ? "" : `${city.code}.${city.uf}.${encodeURIComponent(city.name)}`;
  const age = city === null ? 0 : maxAgeSeconds;
  return `${cityCookie}=${value}; path=/; max-age=${age}; samesite=lax${secure ? "; secure" : ""}`;
}
