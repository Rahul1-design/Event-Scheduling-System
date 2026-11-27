import { z } from "zod";

export const createBookingSchema = z.object({
  eventId: z.uuid(),
  seats: z.number().int().min(1).max(10),
  tier: z.enum(["REGULAR", "VIP"]).default("REGULAR"),
});

/** Payments are simulated. `outcome` lets users (and tests) try both paths. */
export const payBookingSchema = z.object({
  outcome: z.enum(["SUCCESS", "FAILURE"]).default("SUCCESS"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type PayBookingInput = z.infer<typeof payBookingSchema>;
