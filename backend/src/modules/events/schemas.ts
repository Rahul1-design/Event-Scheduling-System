import { z } from "zod";
import { isDate, isoDateTime } from "../../lib/schemas";

export const scheduleModeSchema = z.enum(["SINGLE", "MULTI_DAY", "DAILY"]);
export type ScheduleModeValue = z.infer<typeof scheduleModeSchema>;

export const MAX_SCHEDULE_ENTRIES = 366;
const MAX_EVENT_MINUTES = MAX_SCHEDULE_ENTRIES * 24 * 60;

const scheduleEntrySchema = z
  .object({
    startsAt: isoDateTime,
    endsAt: isoDateTime,
  })
  .refine((value) => !isDate(value.startsAt) || !isDate(value.endsAt) || value.endsAt > value.startsAt, {
    message: "Each schedule entry must end after it starts",
    path: ["endsAt"],
  });

export const schedulesSchema = z.array(scheduleEntrySchema).min(1).max(MAX_SCHEDULE_ENTRIES);

const eventFields = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).optional(),
  expectedAttendees: z.number().int().min(1).max(200_000),
  durationMinutes: z.number().int().min(15).max(MAX_EVENT_MINUTES),
  ticketPrice: z.number().min(0).max(1_000_000),
  vipTicketPrice: z.number().min(0).max(1_000_000).nullable().optional(),
  scheduleMode: scheduleModeSchema.optional(),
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

type ScheduleShapeFields = {
  scheduleMode?: ScheduleModeValue;
  schedules?: Array<{ startsAt: Date; endsAt: Date }>;
  venueId?: string;
};

type ShapeContext = { addIssue: (issue: { code: "custom"; message: string; path: (string | number)[] }) => void };

function validateScheduleShape(value: ScheduleShapeFields, ctx: ShapeContext): void {
  if (value.schedules) {
    if (value.scheduleMode === "SINGLE" && value.schedules.length > 1) {
      ctx.addIssue({
        code: "custom",
        message: "A single-day event can only have one schedule entry",
        path: ["schedules"],
      });
    }
    if (value.scheduleMode === "MULTI_DAY" && value.schedules.length !== 1) {
      ctx.addIssue({
        code: "custom",
        message: "A multi-day continuous event needs one continuous start and end entry",
        path: ["schedules"],
      });
    }
  }
  if (value.venueId && !value.schedules) {
    ctx.addIssue({
      code: "custom",
      message: "Provide the schedule entries before assigning a venue",
      path: ["venueId"],
    });
  }
}

const windowMessage = {
  message: "Give both windowStart and windowEnd, and make the window at least as long as the event",
  path: ["windowEnd"],
};

export const createEventSchema = eventFields
  .extend({
    venueId: z.uuid().optional(),
    schedules: schedulesSchema.optional(),
  })
  .refine(windowIsConsistent, windowMessage)
  .superRefine(validateScheduleShape);

export const updateEventSchema = eventFields
  .partial()
  .extend({ schedules: schedulesSchema.optional() })
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" })
  .refine(windowIsConsistent, windowMessage)
  .superRefine(validateScheduleShape);

export const scheduleEventSchema = z
  .object({
    venueId: z.uuid(),
    /** Legacy single-day payload. */
    startsAt: isoDateTime.optional(),
    /** New explicit per-occurrence payload (one item for single/multi-day, many for daily). */
    schedules: schedulesSchema.optional(),
  })
  .refine((value) => !(value.startsAt && value.schedules), {
    message: "Provide either startsAt or schedules, not both",
    path: ["schedules"],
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
export type ScheduleModeInput = z.infer<typeof scheduleModeSchema>;
export type AutoScheduleInput = z.infer<typeof autoScheduleSchema>;
export type FinalizeEventInput = z.infer<typeof finalizeEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuery>;
