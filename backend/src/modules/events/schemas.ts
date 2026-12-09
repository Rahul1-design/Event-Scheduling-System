import { z } from "zod";
import { isDate, isoDateTime } from "../../lib/schemas";

const eventFields = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).optional(),
  expectedAttendees: z.number().int().min(1).max(200_000),
  durationMinutes: z.number().int().min(15).max(24 * 60),
  ticketPrice: z.number().min(0).max(1_000_000),
  vipTicketPrice: z.number().min(0).max(1_000_000).nullable().optional(),
  windowStart: isoDateTime.optional(),
  windowEnd: isoDateTime.optional(),
});

type WindowFields = { windowStart?: Date; windowEnd?: Date; durationMinutes?: number };

function windowIsConsistent(value: WindowFields): boolean {
  if (value.windowStart === undefined && value.windowEnd === undefined) return true;
  if (value.windowStart === undefined || value.windowEnd === undefined) return false;
  // A malformed date already has its own field error; do not crash on it here.
  if (!isDate(value.windowStart) || !isDate(value.windowEnd)) return true;
  if (value.windowEnd <= value.windowStart) return false;
  if (value.durationMinutes !== undefined) {
    return value.windowEnd.getTime() - value.windowStart.getTime() >= value.durationMinutes * 60_000;
  }
  return true;
}

const windowMessage = {
  message: "Give both windowStart and windowEnd, and make the window at least as long as the event",
  path: ["windowEnd"],
};

export const createEventSchema = eventFields.refine(windowIsConsistent, windowMessage);

export const updateEventSchema = eventFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" })
  .refine(windowIsConsistent, windowMessage);

export const scheduleEventSchema = z.object({
  venueId: z.uuid(),
  startsAt: isoDateTime,
});

export const autoScheduleSchema = z.object({
  eventIds: z
    .array(z.uuid())
    .min(1)
    .max(10)
    .refine((ids) => new Set(ids).size === ids.length, { message: "Event ids must be unique" }),
  dryRun: z.boolean().default(false),
});

export const rejectEventSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const finalizeEventSchema = z.object({
  outcome: z.enum(["COMPLETED", "NOT_HELD"]),
  notes: z.string().trim().max(500).optional(),
});

export const listEventsQuery = z.object({
  status: z
    .enum(["DRAFT", "PENDING_APPROVAL", "SCHEDULED", "REJECTED", "CANCELLED", "COMPLETED", "NOT_HELD"])
    .optional(),
  venueId: z.uuid().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ScheduleEventInput = z.infer<typeof scheduleEventSchema>;
export type AutoScheduleInput = z.infer<typeof autoScheduleSchema>;
export type FinalizeEventInput = z.infer<typeof finalizeEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuery>;
