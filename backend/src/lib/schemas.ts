import { z } from "zod";

export const idParams = z.object({ id: z.uuid() });

/** ISO-8601 date-time string (with offset or Z) converted to a Date. */
export const isoDateTime = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export function parseQuery<T extends z.ZodType>(schema: T, query: unknown): z.infer<T> {
  return schema.parse(query);
}

/**
 * Object-level refinements still run when a field failed to parse, so the
 * field may be a raw string instead of a Date. Refinements use this guard and
 * let the field's own error be reported instead of crashing.
 */
export function isDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}
