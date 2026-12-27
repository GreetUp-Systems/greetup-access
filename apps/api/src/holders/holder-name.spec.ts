import { isName, tidyName } from "./holder-name";

describe("tidyName", () => {
  it.each([
    ["MARINA", "first", "Marina"],
    ["  joão   pedro ", "first", "João Pedro"],
    ["maria DE lourdes", "first", "Maria de Lourdes"],
    ["dos santos", "last", "dos Santos"],
    ["TEIXEIRA DOS SANTOS E SILVA", "last", "Teixeira dos Santos e Silva"],
    ["d'ávila", "last", "D'Ávila"],
    ["saint-clair", "last", "Saint-Clair"],
    ["ÉRICA", "first", "Érica"],
    ["e\u0301rica", "first", "Érica"],
  ] as const)("writes %j as a document does", (typed, part, expected) => {
    expect(tidyName(typed, part)).toBe(expected);
  });

  it("does not change a name it already tidied", () => {
    for (const name of ["João Pedro", "Maria de Lourdes", "D'Ávila"]) {
      expect(tidyName(name, "first")).toBe(name);
    }
  });
});

describe("isName", () => {
  it.each(["Sá", "D'Ávila", "Saint-Clair", "José C.", "Ng"])("accepts %j", (name) => {
    expect(isName(name)).toBe(true);
  });

  it.each(["", "A", "A.", "Ana 2", "Ana_", "ana@email.com", "Ana 😀", "--", "Ana\u200b"])(
    "refuses %j",
    (name) => {
      expect(isName(name)).toBe(false);
    },
  );
});
