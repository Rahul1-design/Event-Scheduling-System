import { z } from "zod";

export const verifyTicketSchema = z.object({
  code: z.string().trim().min(10).max(200),
  /** false = look the ticket up without marking it as used. */
  checkIn: z.boolean().default(true),
});

export type VerifyTicketInput = z.infer<typeof verifyTicketSchema>;
