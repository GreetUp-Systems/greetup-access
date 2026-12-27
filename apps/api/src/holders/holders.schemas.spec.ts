import { parseHolder } from "./holders.schemas";

const typed = { firstName: "MARINA", lastName: "dos  santos", email: " Marina@Email.com " };
const tidied = { firstName: "Marina", lastName: "dos Santos", email: "marina@email.com" };

describe("parseHolder", () => {
  it("tidies what was typed", () => {
    expect(parseHolder(typed, false)).toEqual({ holder: { ...tidied, document: null } });
    expect(parseHolder({ ...typed, document: "529.982.247-25" }, true)).toEqual({
      holder: { ...tidied, document: "52998224725" },
    });
  });

  it("drops a CPF that the event does not ask for", () => {
    for (const document of ["529.982.247-25", "nothing"]) {
      expect(parseHolder({ ...typed, document }, false)).toEqual({
        holder: { ...tidied, document: null },
      });
    }
  });

  it("says which fields are wrong, never what was typed", () => {
    expect(parseHolder({ ...typed, lastName: "S", email: "marina" }, false)).toEqual({
      wrong: ["lastName", "email"],
    });
    expect(parseHolder(typed, true)).toEqual({ wrong: ["document"] });
    expect(parseHolder({ ...typed, document: "529.982.247-24" }, true)).toEqual({
      wrong: ["document"],
    });
    expect(parseHolder({ firstName: "a".repeat(61), lastName: 1 }, false)).toEqual({
      wrong: ["firstName", "lastName", "email"],
    });
    expect(parseHolder(null, false)).toEqual({ wrong: ["firstName", "lastName", "email"] });
    expect(parseHolder("Marina", true)).toEqual({
      wrong: ["firstName", "lastName", "email", "document"],
    });
  });
});
