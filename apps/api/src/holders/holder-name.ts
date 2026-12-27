const particles = new Set(["de", "da", "do", "das", "dos", "e"]);
const allowed = /^[\p{L}\p{M}'’ .-]+$/u;

/**
 * A name as a document writes it, whatever the capitals it was typed with (SPEC-019 §6):
 * `MARINA dos santos` becomes `Marina dos Santos`. A particle keeps its lowercase, except as the
 * first word of a first name.
 */
export function tidyName(value: string, part: "first" | "last"): string {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((word, index) =>
      particles.has(word) && !(part === "first" && index === 0)
        ? word
        : word.replace(
            /(^|['’.-])(\p{L})/gu,
            (_match, before: string, letter: string) => before + letter.toLocaleUpperCase("pt-BR"),
          ),
    )
    .join(" ");
}

/** Letters, with the marks that names have, and at least two of them. */
export function isName(value: string): boolean {
  return allowed.test(value) && value.replace(/[^\p{L}]/gu, "").length >= 2;
}
