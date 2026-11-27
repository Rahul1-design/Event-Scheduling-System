import { z } from "zod";

const passwordSchema = z.string().min(8).max(72);
const emailSchema = z.string().trim().email().max(120).transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(["EVENT_ORGANIZER", "ATTENDEE"]),
  phone: z.string().trim().min(7).max(20).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
