const visibleDigits = 6;

/** The CPF as the door and the screens show it: `•••.456.789-••`. */
export function maskCpf(document: string): string {
  return `•••.${document.slice(3, 6)}.${document.slice(6, 9)}-••`;
}

/**
 * Whether the CPF is the one BlindPay verified. It shows only the six digits in the middle,
 * `***.456.789-**` (SPEC-011 §3); null when it shows fewer, as there is nothing to compare with.
 */
export function matchesVerifiedDocument(document: string, shown: string | null): boolean | null {
  const places = [...(shown ?? "").replace(/[.\-\s]/g, "")];
  if (
    places.length !== document.length ||
    places.filter((place) => /\d/.test(place)).length < visibleDigits
  ) {
    return null;
  }
  return places.every((place, index) => !/\d/.test(place) || place === document[index]);
}
