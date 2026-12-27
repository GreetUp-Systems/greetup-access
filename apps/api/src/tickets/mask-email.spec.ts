import { maskEmail } from "./mask-email";

describe("maskEmail", () => {
  it.each([
    ["mariana@example.com", "mar•••@example.com"],
    ["rita@example.com", "rit•••@example.com"],
    ["ana@example.com", "a•••@example.com"],
    ["x@example.com", "x•••@example.com"],
    ["without-at", "•••"],
    ["@example.com", "•••"],
  ])("shows %s as %s", (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });
});
