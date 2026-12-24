/** A text as the search compares it: no accents, no capitals (SPEC-016 S8). */
export function foldText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** The text cut where `term` (already folded) was found the first time, to highlight it. */
export function highlight(text: string, term: string): Array<{ text: string; found: boolean }> {
  const characters = [...text];
  // One entry per character, so a place in the folded text is a place in the real one.
  const folded = characters.map((character) => foldText(character));
  const at = term === "" ? -1 : folded.join("").indexOf(term);
  if (at === -1) {
    return [{ text, found: false }];
  }
  let start = -1;
  let end = characters.length;
  let position = 0;
  for (const [index, piece] of folded.entries()) {
    if (start === -1 && position + piece.length > at) {
      start = index;
    }
    if (position >= at + term.length) {
      end = index;
      break;
    }
    position += piece.length;
  }
  return [
    { text: characters.slice(0, start).join(""), found: false },
    { text: characters.slice(start, end).join(""), found: true },
    { text: characters.slice(end).join(""), found: false },
  ].filter((part) => part.text !== "");
}
