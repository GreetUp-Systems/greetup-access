import { parseCpf } from "./cpf";

describe("parseCpf", () => {
  it.each(["529.982.247-25", "52998224725", " 529 982 247 25 "])("reads %j", (value) => {
    expect(parseCpf(value)).toBe("52998224725");
  });

  it.each(["", "529.982.247-24", "529.982.247-15", "5299822472", "111.111.111-11", "5299822472a"])(
    "refuses %j",
    (value) => {
      expect(parseCpf(value)).toBeNull();
    },
  );
});
