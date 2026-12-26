import {
  checkCover,
  COVER_MAX_BYTES,
  coverContentType,
  coverProblemText,
  formatMegabytes,
  coverIsCut,
} from "./event-cover";

const file = (name: string, type: string, size: number) => ({ name, type, size });

describe("checkCover", () => {
  it("takes a JPG, PNG or WebP up to 5 MB", () => {
    expect(checkCover(file("capa.jpg", "image/jpeg", 1_000))).toBeNull();
    expect(checkCover(file("capa.png", "image/png", COVER_MAX_BYTES))).toBeNull();
    expect(checkCover(file("capa.webp", "image/webp", 2_000_000))).toBeNull();
  });

  it("refuses another type, a file above 5 MB and an empty one", () => {
    expect(checkCover(file("capa.gif", "image/gif", 1_000))).toEqual({ kind: "type" });
    expect(checkCover(file("capa.pdf", "application/pdf", 1_000))).toEqual({ kind: "type" });
    expect(checkCover(file("capa.jpg", "image/jpeg", COVER_MAX_BYTES + 1))).toEqual({
      kind: "size",
      bytes: COVER_MAX_BYTES + 1,
    });
    expect(checkCover(file("capa.png", "image/png", 0))).toEqual({ kind: "refused" });
  });

  it("goes by the extension when the browser gives no type", () => {
    expect(coverContentType(file("capa.JPEG", "", 1))).toBe("image/jpeg");
    expect(coverContentType(file("capa.webp", "", 1))).toBe("image/webp");
    expect(coverContentType(file("capa", "", 1))).toBeNull();
    // A type the browser gave is the one that counts.
    expect(coverContentType(file("capa.png", "image/svg+xml", 1))).toBeNull();
  });
});

describe("coverProblemText", () => {
  it("says the size of a file too large (682:16254)", () => {
    expect(coverProblemText({ kind: "size", bytes: Math.round(8.4 * 1024 * 1024) })).toBe(
      "Ela tem 8,4 MB. O limite é 5 MB.",
    );
  });

  it("says what is accepted for another type or an image refused", () => {
    expect(coverProblemText({ kind: "type" })).toBe("Use uma imagem JPG, PNG ou WebP.");
    expect(coverProblemText({ kind: "refused" })).toBe(
      "Escolha outra imagem, em JPG, PNG ou WebP.",
    );
  });

  it("rounds the size up, so a file just above the limit is never 5,0 MB", () => {
    expect(formatMegabytes(COVER_MAX_BYTES + 1)).toBe("5,1 MB");
    expect(formatMegabytes(12 * 1024 * 1024)).toBe("12,0 MB");
  });
});

describe("coverIsCut", () => {
  it("says when the sides are left out of 16:9", () => {
    expect(coverIsCut(1920, 1080)).toBe(false);
    // A pixel more or less is no cut.
    expect(coverIsCut(1200, 676)).toBe(false);
    expect(coverIsCut(1080, 1080)).toBe(true);
    expect(coverIsCut(2100, 900)).toBe(true);
  });
});
