import { z } from "zod";

const attemptId = z.string().uuid();

/** Exactly one of the two; a text longer than any QR code holds is not a reading. */
export const checkInSchema = z.union([
  z.object({ attemptId, qrToken: z.string().min(1).max(7_100) }).strict(),
  z.object({ attemptId, code: z.string().min(1).max(20) }).strict(),
]);

export type CheckInInput = z.infer<typeof checkInSchema>;
