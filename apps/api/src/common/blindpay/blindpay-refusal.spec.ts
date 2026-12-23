import { describeRefusal, refusalCode } from "./blindpay-refusal";

const sent = {
  type: "individual",
  first_name: "Ana Maria",
  last_name: "São Tomé",
  email: "ana@example.com",
  tax_id: "52998224725",
  phone_number: "+5511988887777",
  date_of_birth: "1990-05-15T00:00:00.000Z",
  selfie_file: "https://files.blindpay.com/private-selfie.png",
  owners: [{ last_name: "Quilombo" }],
};

describe("describeRefusal", () => {
  it("keeps the fields BlindPay names and the trace for its support", () => {
    const text = describeRefusal(
      {
        success: false,
        message: "validation_failed",
        errors: ["id_doc_number is required", "nationality is required"],
        trace_id: "0af7651916cd43dd8448eb211c80319c",
      },
      sent,
    );

    expect(text).toContain("validation_failed");
    expect(text).toContain("id_doc_number is required");
    expect(text).toContain("nationality is required");
    expect(text).toContain("trace 0af7651916cd43dd8448eb211c80319c");
  });

  it("never repeats what was sent, in any shape or format", () => {
    const text = describeRefusal(
      {
        error: {
          issues: [
            { path: ["first_name"], received: "ANA" },
            { path: ["last_name"], message: "são tomé is not accepted" },
            { path: ["tax_id"], message: "529.982.247-25 is not valid" },
            { path: ["phone_number"], message: "(11) 98888-7777 is not valid" },
            { path: ["date_of_birth"], message: "15/05/1990 is not valid" },
            { path: ["email"], received: "ana@example.com" },
            { path: ["selfie_file"], received: "https://files.blindpay.com/private-selfie.png" },
            { path: ["owners", 0, "last_name"], received: "Quilombo" },
          ],
        },
      },
      sent,
    );

    expect(text).toContain("first_name");
    expect(text).toContain("tax_id");
    expect(text).not.toMatch(
      /\bana\b|tomé|529|247-25|98888|7777|1990|example\.com|private-selfie|quilombo/i,
    );
  });

  it("limits the size and accepts an answer without JSON", () => {
    expect(describeRefusal({ errors: ["required ".repeat(500)] }, sent).length).toBe(800);
    expect(describeRefusal(undefined, sent)).toBe("no JSON body");
  });
});

describe("refusalCode", () => {
  it("prefers the code and falls back to a message that is a code", () => {
    expect(refusalCode({ code: "TOS_NOT_FOUND", message: "tos_not_found" })).toBe("TOS_NOT_FOUND");
    expect(refusalCode({ message: "validation_failed" })).toBe("validation_failed");
  });

  it("ignores a sentence and an answer without either", () => {
    expect(refusalCode({ message: "One or more params are not valid" })).toBeUndefined();
    expect(refusalCode({ errors: [] })).toBeUndefined();
    expect(refusalCode(undefined)).toBeUndefined();
  });
});
