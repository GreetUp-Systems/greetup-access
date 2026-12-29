import { z } from "zod";

const filterShape = {
  /** Every word has to appear in the name, the e-mail or the code. */
  query: z.string().trim().max(100).optional(),
  entry: z.enum(["entered", "not_entered"]).optional(),
  ticketTypeId: z.string().uuid().optional(),
};

export const participantsFilterSchema = z.object(filterShape).strict();

export const participantsSearchSchema = z
  .object({
    ...filterShape,
    cursor: z.string().max(1_000).optional(),
    limit: z.number().int().min(1).max(200).default(50),
  })
  .strict();

export type ParticipantsFilter = z.infer<typeof participantsFilterSchema>;
