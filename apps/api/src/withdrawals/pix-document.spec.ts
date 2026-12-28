import { maskCpf, matchesVerifiedDocument } from "./pix-document";

describe("the CPF that receives the Pix", () => {
  it("is shown with only the six digits in the middle", () => {
    expect(maskCpf("52998224725")).toBe("•••.982.247-••");
  });

  it.each(["***.982.247-**", "•••.982.247-••", "529.982.247-25", "52998224725"])(
    "is the verified one when BlindPay shows %s",
    (shown) => {
      expect(matchesVerifiedDocument("52998224725", shown)).toBe(true);
    },
  );

  it.each(["***.444.777-**", "529.982.247-26"])("is another person's against %s", (shown) => {
    expect(matchesVerifiedDocument("52998224725", shown)).toBe(false);
  });

  it.each([null, "", "•••• 4725", "***.***.247-**", "12.345.678/0001-90"])(
    "cannot be compared with %s",
    (shown) => {
      expect(matchesVerifiedDocument("52998224725", shown)).toBeNull();
    },
  );
});
