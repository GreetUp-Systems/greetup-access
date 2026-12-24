import { foldText, highlight } from "./search-text";

const found = (text: string, term: string): string =>
  highlight(text, foldText(term))
    .map((part) => (part.found ? `[${part.text}]` : part.text))
    .join("");

it("compares without accents or capitals", () => {
  expect(foldText("São João")).toBe("sao joao");
});

it.each([
  ["São Paulo, SP", "sao", "[São] Paulo, SP"],
  ["Samba no Pé", "pé", "Samba no [Pé]"],
  ["Samba no Pé", "samba no pe", "[Samba no Pé]"],
  ["Festa da Festa", "festa", "[Festa] da Festa"],
  ["Riso Solto", "jazz", "Riso Solto"],
  ["Riso Solto", "", "Riso Solto"],
  ["🎉 Noite", "noite", "🎉 [Noite]"],
])("highlights in %s what %s found", (text, term, expected) => {
  expect(found(text, term)).toBe(expected);
});
