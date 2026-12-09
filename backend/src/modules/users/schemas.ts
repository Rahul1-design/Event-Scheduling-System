import { z } from "zod";

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(7).max(20).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(72),
    newPassword: z.string().min(8).max(72),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "The new password must be different from the current one",
    path: ["newPassword"],
  });

export const listUsersQuery = z.object({
  role: z.enum(["ADMIN", "VENUE_MANAGER", "EVENT_ORGANIZER", "ATTENDEE"]).optional(),
  search: z.string().trim().min(1).max(80).optional(),
});

export const setStatusSchema = z.object({ isActive: z.boolean() });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuery>;
