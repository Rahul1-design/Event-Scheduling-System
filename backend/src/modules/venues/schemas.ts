import { z } from "zod";
import { isDate, isoDateTime } from "../../lib/schemas";

const venueFields = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80),
  capacity: z.number().int().min(1).max(200_000),
  description: z.string().trim().max(1000).optional(),
});

export const createVenueSchema = venueFields;

export const updateVenueSchema = venueFields
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" });

export const listVenuesQuery = z.object({
  city: z.string().trim().max(80).optional(),
  minCapacity: z.coerce.number().int().min(1).optional(),
  mine: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

const MIN_WINDOW_MS = 30 * 60 * 1000;

export const availabilitySchema = z
  .object({ startsAt: isoDateTime, endsAt: isoDateTime })
  .refine((value) => !isDate(value.startsAt) || !isDate(value.endsAt) || value.endsAt > value.startsAt, {
    message: "endsAt must be after startsAt",
    path: ["endsAt"],
  })
  .refine(
    (value) =>
      !isDate(value.startsAt) || !isDate(value.endsAt) || value.endsAt.getTime() - value.startsAt.getTime() >= MIN_WINDOW_MS,
    {
      message: "An availability window must be at least 30 minutes long",
      path: ["endsAt"],
    },
  );

export const availabilityParams = z.object({ id: z.uuid(), availabilityId: z.uuid() });

const exceptionRange = {
  isRangeValid: (value: { startsAt: unknown; endsAt: unknown }) =>
    !isDate(value.startsAt) || !isDate(value.endsAt) || value.endsAt > value.startsAt,
};

export const venueSpecialHoursSchema = z
  .object({
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    note: z.string().trim().max(200).optional(),
  })
  .refine(exceptionRange.isRangeValid, { message: "endsAt must be after startsAt", path: ["endsAt"] });

export const venueClosureSchema = z
  .object({
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    reason: z.string().trim().max(200).optional(),
  })
  .refine(exceptionRange.isRangeValid, { message: "endsAt must be after startsAt", path: ["endsAt"] });

export const venueExceptionParams = z.object({ id: z.uuid(), exceptionId: z.uuid() });

export type CreateVenueInput = z.infer<typeof createVenueSchema>;
export type UpdateVenueInput = z.infer<typeof updateVenueSchema>;
export type ListVenuesQuery = z.infer<typeof listVenuesQuery>;
export type AvailabilityInput = z.infer<typeof availabilitySchema>;
export type VenueSpecialHoursInput = z.infer<typeof venueSpecialHoursSchema>;
export type VenueClosureInput = z.infer<typeof venueClosureSchema>;
