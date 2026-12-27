import { z } from "zod";

import { parseCpf } from "./cpf";
import { isName, tidyName } from "./holder-name";
import { type HolderField, holderFields, type HolderInput } from "./holders.types";

const name = (part: "first" | "last", max: number) =>
  z
    .string()
    .max(200)
    .transform((value) => tidyName(value, part))
    .refine((value) => value.length <= max && isName(value));

const person = z.object({
  firstName: name("first", 60),
  lastName: name("last", 80),
  email: z.string().trim().toLowerCase().max(320).email(),
});

const personWithDocument = person.extend({
  document: z
    .string()
    .max(20)
    .transform((value, context) => {
      const digits = parseCpf(value);
      if (digits === null) {
        context.addIssue({ code: z.ZodIssueCode.custom });
        return z.NEVER;
      }
      return digits;
    }),
});

export const purchaseHoldersSchema = z.object({ holders: z.array(z.unknown()).max(10) }).strict();

/**
 * One holder, or the fields that are wrong. A CPF sent to an event that does not ask for it is
 * dropped, never stored. The values themselves never go into an error.
 */
export function parseHolder(
  value: unknown,
  requiresDocument: boolean,
): { holder: HolderInput } | { wrong: HolderField[] } {
  const result = (requiresDocument ? personWithDocument : person).safeParse(value);
  if (result.success) {
    return { holder: { document: null, ...result.data } };
  }
  const paths = new Set(result.error.issues.map((issue) => issue.path[0]));
  return {
    wrong: holderFields.filter((field) =>
      paths.has(undefined) ? field !== "document" || requiresDocument : paths.has(field),
    ),
  };
}
