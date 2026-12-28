import { z } from "zod";

export const pixAccountSchema = z.object({ document: z.string().max(20) }).strict();

export const newWithdrawalSchema = z.union([
  z.object({ receiveCents: z.number().int().positive().max(1_000_000_000) }).strict(),
  z.object({ all: z.literal(true) }).strict(),
]);

export const signatureSchema = z
  .object({
    hash: z.string().regex(/^[0-9a-f]{64}$/),
    signature: z.string().regex(/^0x[0-9a-fA-F]{128}$/),
  })
  .strict();
