import { ApiError } from "./api/client";
import {
  changeHolderFailure,
  draftsOf,
  emptyHolder,
  fullName,
  holderDetail,
  holderProblems,
  holdersComplete,
  saveHoldersFailure,
  tidyName,
  toHolder,
} from "./holders";

const marina = {
  firstName: "Marina",
  lastName: "Alves",
  email: "marina@email.com",
  document: "529.982.247-25",
};
const stored = { ...marina, document: "52998224725" };

describe("tidyName", () => {
  // The same cases as the API (apps/api/src/holders/holder-name.spec.ts).
  it.each([
    ["MARINA", "first", "Marina"],
    ["  joão   pedro ", "first", "João Pedro"],
    ["maria DE lourdes", "first", "Maria de Lourdes"],
    ["dos santos", "last", "dos Santos"],
    ["d'ávila", "last", "D'Ávila"],
    ["saint-clair", "last", "Saint-Clair"],
  ] as const)("writes %j as a document does", (typed, part, expected) => {
    expect(tidyName(typed, part)).toBe(expected);
  });
});

describe("holderProblems", () => {
  it("says what is missing in each field", () => {
    expect(holderProblems(emptyHolder, true)).toEqual({
      firstName: "Digite o nome.",
      lastName: "Digite o sobrenome.",
      email: "Confira o e-mail.",
      document: "CPF inválido. Confira os números.",
    });
    expect(holderProblems({ ...emptyHolder, firstName: "Ana 2", lastName: "S" }, false)).toEqual({
      firstName: "Use só letras, como no documento.",
      lastName: "Use só letras, como no documento.",
      email: "Confira o e-mail.",
    });
  });

  it("accepts a whole holder, and the CPF only counts where it is asked for", () => {
    expect(holderProblems(marina, true)).toEqual({});
    expect(holderProblems({ ...marina, document: "" }, false)).toEqual({});
  });

  it("refuses the CPF of another ticket of the order, not its e-mail", () => {
    expect(holderProblems(marina, true, [{ ...marina, document: "52998224725" }])).toEqual({
      document: "Este CPF já está em outro ingresso.",
    });
    expect(holderProblems(marina, true, [{ ...marina, document: "111.444.777-35" }])).toEqual({});
  });
});

describe("the holders of an order", () => {
  it("start from what is saved, one draft for each ticket", () => {
    expect(draftsOf({ quantity: 2, holders: [stored] })).toEqual([marina, emptyHolder]);
  });

  it("go to the API tidied, with the CPF only when it is asked for", () => {
    const typed = { ...marina, firstName: "MARINA", lastName: "dos  santos", email: " a@b.com " };
    expect(toHolder(typed, true)).toEqual({
      firstName: "Marina",
      lastName: "dos Santos",
      email: "a@b.com",
      document: "52998224725",
    });
    expect(toHolder(typed, false).document).toBeNull();
  });

  it("are complete with every ticket, and the CPF of each where it is asked for", () => {
    const order = { quantity: 1, requiresHolderDocument: true };
    expect(holdersComplete({ ...order, holders: [stored] })).toBe(true);
    expect(holdersComplete({ ...order, holders: [{ ...stored, document: null }] })).toBe(false);
    expect(holdersComplete({ ...order, quantity: 2, holders: [stored] })).toBe(false);
  });

  it("are shown by the name and the contact, the CPF never whole", () => {
    expect(fullName({ firstName: "João Pedro", lastName: "" })).toBe("João Pedro");
    expect(holderDetail(stored)).toBe("marina@email.com · CPF •••.982.247-••");
    expect(holderDetail({ ...stored, document: null })).toBe("marina@email.com");
  });
});

describe("saveHoldersFailure", () => {
  const answered = (status: number, code: string, body: object = {}) =>
    saveHoldersFailure(new ApiError(status, code, code, { code, ...body }));

  it("points at the tickets and fields the API refused", () => {
    expect(
      answered(400, "invalid_holders", {
        errors: [
          { position: 2, field: "email" },
          { position: 2, field: "document" },
        ],
      }),
    ).toEqual({
      kind: "invalid",
      problems: new Map([
        [1, { email: "Confira o e-mail.", document: "CPF inválido. Confira os números." }],
      ]),
    });
    expect(answered(409, "holder_document_repeated", { positions: [3] })).toEqual({
      kind: "invalid",
      problems: new Map([[2, { document: "Este CPF já está em outro ingresso." }]]),
    });
  });

  it("tells an ended reservation, an order that moved on and no answer apart", () => {
    expect(answered(409, "purchase_expired")).toEqual({ kind: "expired" });
    expect(answered(409, "purchase_holders_locked")).toEqual({ kind: "moved_on" });
    expect(answered(400, "invalid_holders", { errors: [] })).toEqual({ kind: "connection" });
    expect(answered(503, "unavailable")).toEqual({ kind: "connection" });
    expect(saveHoldersFailure(new TypeError("offline"))).toEqual({ kind: "connection" });
  });
});

describe("changeHolderFailure", () => {
  const answered = (status: number, code: string, body: object = {}) =>
    changeHolderFailure(new ApiError(status, code, code, { code, ...body }));

  it("tells what to correct from a ticket that went in and from no answer", () => {
    expect(answered(400, "invalid_holder", { fields: ["lastName", "other"] })).toEqual({
      kind: "invalid",
      errors: { lastName: "Use só letras, como no documento." },
    });
    expect(answered(409, "holder_document_repeated")).toEqual({
      kind: "invalid",
      errors: { document: "Este CPF já está em outro ingresso." },
    });
    expect(answered(409, "ticket_already_used")).toEqual({ kind: "used" });
    expect(answered(400, "invalid_holder", {})).toEqual({ kind: "connection" });
    expect(changeHolderFailure(new TypeError("offline"))).toEqual({ kind: "connection" });
  });
});
