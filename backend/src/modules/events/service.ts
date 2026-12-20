import { Prisma, type ScheduleMode } from "@prisma/client";
import { mergeIntervals, solveSchedule, type TimeInterval } from "../../algorithms";
import { deriveEventPhase, isTerminal, type LifecycleView } from "../../domain/eventLifecycle";
import type { AuthUser } from "../../lib/authUser";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { ceilToStep, MINUTE_MS, toInterval } from "../../lib/time";
import { ACTIVE_EVENT_STATUSES } from "../venues/service";
import { eventInclude, getManagedEvent, getOwnEvent, getStaffEvent, getVisibleEvent } from "./access";
import { validateSchedules } from "./rules";
import type {
  AutoScheduleInput,
  CreateEventInput,
  FinalizeEventInput,
  ListEventsQuery,
  ScheduleEventInput,
  UpdateEventInput,
} from "./schemas";

const EDITABLE_STATUSES = ["DRAFT", "REJECTED"] as const;
const SLOT_STEP_MS = 30 * MINUTE_MS;
const MIN_EVENT_MINUTES = 15;

type ScheduleEntry = { startsAt: Date; endsAt: Date };

type WithSeats<T> = T & { seatsTaken: number; seatsAvailable: number | null } & LifecycleView;

type SeatCountable = {
  id: string;
  status: "DRAFT" | "PENDING_APPROVAL" | "SCHEDULED" | "REJECTED" | "CANCELLED" | "COMPLETED" | "NOT_HELD";
  startsAt: Date | null;
  endsAt: Date | null;
  venue: { capacity: number } | null;
};

function withLifecycle<T extends { status: SeatCountable["status"]; startsAt: Date | null; endsAt: Date | null }>(
  event: T,
  now: Date,
): T & LifecycleView {
  return { ...event, ...deriveEventPhase(event, now) };
}

async function addSeatCounts<T extends SeatCountable>(events: T[]): Promise<Array<WithSeats<T>>> {
  if (events.length === 0) return [];
  const now = new Date();
  const rows = await prisma.booking.groupBy({
    by: ["eventId"],
    where: { eventId: { in: events.map((event) => event.id) }, status: "CONFIRMED" },
    _sum: { seats: true },
  });
  const taken = new Map(rows.map((row) => [row.eventId, row._sum.seats ?? 0]));
  return events.map((event) => {
    const seatsTaken = taken.get(event.id) ?? 0;
    return {
      ...withLifecycle(event, now),
      seatsTaken,
      seatsAvailable: event.venue ? Math.max(0, event.venue.capacity - seatsTaken) : null,
    };
  });
}

async function loadVenueForScheduling(id: string) {
  const now = new Date();
  const venue = await prisma.venue.findUnique({
    where: { id },
    include: {
      availability: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
      specialHours: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
      closures: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
    },
  });
  if (!venue) throw new AppError(404, "NOT_FOUND", "Venue not found");
  return venue;
}

/** Time already taken by active events, grouped by venue. */
async function loadBusy(venueIds: string[]): Promise<Map<string, TimeInterval[]>> {
  const busy = new Map<string, TimeInterval[]>();
  if (venueIds.length === 0) return busy;
  const now = new Date();
  const activeStatuses = [...ACTIVE_EVENT_STATUSES];

  // Per-occurrence schedule rows are the source of truth for multi-day and
  // daily events. Events created before the schedule table existed are read
  // from the event's overall range as a fallback.
  const [blocks, legacyEvents] = await Promise.all([
    prisma.eventSchedule.findMany({
      where: {
        venueId: { in: venueIds },
        endsAt: { gt: now },
        event: { status: { in: activeStatuses } },
      },
      select: { venueId: true, startsAt: true, endsAt: true },
    }),
    prisma.event.findMany({
      where: {
        venueId: { in: venueIds },
        status: { in: activeStatuses },
        endsAt: { gt: now },
        schedules: { none: {} },
      },
      select: { venueId: true, startsAt: true, endsAt: true },
    }),
  ]);

  const add = (venueId: string | null, startsAt: Date | null, endsAt: Date | null) => {
    if (!venueId || !startsAt || !endsAt) return;
    const list = busy.get(venueId) ?? [];
    list.push(toInterval(startsAt, endsAt));
    busy.set(venueId, list);
  };
  for (const block of blocks) add(block.venueId, block.startsAt, block.endsAt);
  for (const event of legacyEvents) add(event.venueId, event.startsAt, event.endsAt);
  return busy;
}

function sortSchedules(schedules: readonly ScheduleEntry[]): ScheduleEntry[] {
  return [...schedules].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.endsAt.getTime() - b.endsAt.getTime());
}

function scheduleBounds(schedules: readonly ScheduleEntry[]): { startsAt: Date; endsAt: Date } {
  const sorted = sortSchedules(schedules);
  const startsAt = sorted[0].startsAt;
  const endsAt = sorted.reduce((latest, entry) => (entry.endsAt > latest ? entry.endsAt : latest), sorted[0].endsAt);
  return { startsAt, endsAt };
}

function durationForSchedules(mode: ScheduleMode, schedules: readonly ScheduleEntry[]): number {
  const minutes = (entry: ScheduleEntry) => Math.max(1, Math.round((entry.endsAt.getTime() - entry.startsAt.getTime()) / MINUTE_MS));
  if (mode === "DAILY") return Math.max(...schedules.map(minutes));
  if (mode === "MULTI_DAY") {
    const bounds = scheduleBounds(schedules);
    return Math.max(1, Math.round((bounds.endsAt.getTime() - bounds.startsAt.getTime()) / MINUTE_MS));
  }
  return minutes(schedules[0]);
}

function assertModeShape(mode: ScheduleMode, schedules: readonly ScheduleEntry[]): void {
  if (schedules.length === 0) {
    throw new AppError(422, "EMPTY_SCHEDULE", "At least one schedule entry is required");
  }
  if (mode === "SINGLE" && schedules.length > 1) {
    throw new AppError(422, "INVALID_SCHEDULE", "A single-day event can only have one schedule entry");
  }
  if (mode === "MULTI_DAY" && schedules.length !== 1) {
    throw new AppError(422, "INVALID_SCHEDULE", "A multi-day continuous event needs one continuous start and end entry");
  }
  for (const [index, entry] of schedules.entries()) {
    const minutes = (entry.endsAt.getTime() - entry.startsAt.getTime()) / MINUTE_MS;
    if (!Number.isFinite(minutes) || minutes < MIN_EVENT_MINUTES) {
      throw new AppError(422, "INVALID_SCHEDULE", `Schedule entry ${index + 1} must last at least ${MIN_EVENT_MINUTES} minutes`);
    }
  }
}

type SchedulingVenue = Awaited<ReturnType<typeof loadVenueForScheduling>>;

function assertValidSchedules(
  schedules: readonly ScheduleEntry[],
  venue: SchedulingVenue,
  busy: readonly TimeInterval[],
  attendees: number,
): ScheduleEntry[] {
  const sorted = sortSchedules(schedules);
  const violations = validateSchedules({
    now: Date.now(),
    schedules: sorted.map((entry) => ({ startsAt: entry.startsAt.getTime(), endsAt: entry.endsAt.getTime() })),
    attendees,
    venue: {
      isActive: venue.isActive,
      capacity: venue.capacity,
      availability: venue.availability.map((window) => toInterval(window.startsAt, window.endsAt)),
      specialHours: venue.specialHours.map((window) => toInterval(window.startsAt, window.endsAt)),
      closures: venue.closures.map((window) => toInterval(window.startsAt, window.endsAt)),
      busy,
    },
  });
  if (violations.length === 0) return sorted;

  const all = violations.map((violation) => ({
    index: violation.index,
    code: violation.code,
    status: violation.status,
    message: violation.message,
    startsAt: new Date(violation.start).toISOString(),
    endsAt: new Date(violation.end).toISOString(),
    details: violation.details,
  }));
  const first = violations[0];
  const extra =
    first.details && typeof first.details === "object" ? (first.details as Record<string, unknown>) : {};
  throw new AppError(first.status, first.code, first.message, {
    ...extra,
    index: first.index,
    startsAt: new Date(first.start).toISOString(),
    endsAt: new Date(first.end).toISOString(),
    violations: all,
  });
}

const money = (value: number): Prisma.Decimal => new Prisma.Decimal(value.toFixed(2));

export async function listEvents(user: AuthUser, query: ListEventsQuery) {
  const where: Prisma.EventWhereInput = {};
  if (user.role === "EVENT_ORGANIZER") {
    where.organizerId = user.id;
  } else if (user.role === "VENUE_MANAGER") {
    where.venue = { managerId: user.id };
  } else {
    where.status = "SCHEDULED";
    where.startsAt = { gt: new Date() };
  }
  if (query.status && user.role !== "ATTENDEE") where.status = query.status;
  if (query.venueId) where.venueId = query.venueId;

  const events = await prisma.event.findMany({
    where,
    include: eventInclude,
    orderBy: [{ startsAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  });
  return addSeatCounts(events);
}

export async function getEvent(user: AuthUser, id: string) {
  const event = await getVisibleEvent(user, id);
  const [withSeats] = await addSeatCounts([event]);
  return withSeats;
}

export async function createEvent(user: AuthUser, input: CreateEventInput) {
  const mode: ScheduleMode = input.scheduleMode ?? "SINGLE";
  let schedules = input.schedules ? sortSchedules(input.schedules) : [];
  if (schedules.length > 0) assertModeShape(mode, schedules);

  let venue: SchedulingVenue | null = null;
  let bounds: { startsAt: Date; endsAt: Date } | null = null;
  if (input.venueId) {
    venue = await loadVenueForScheduling(input.venueId);
    if (schedules.length === 0) {
      throw new AppError(422, "SCHEDULE_REQUIRED", "Add at least one schedule entry before assigning a venue");
    }
    const busy = await loadBusy([venue.id]);
    schedules = assertValidSchedules(schedules, venue, busy.get(venue.id) ?? [], input.expectedAttendees);
    bounds = scheduleBounds(schedules);
  } else if (schedules.length > 0) {
    // Drafts keep the proposed schedule so the organizer can pick a venue
    // later without re-entering every day.
    bounds = scheduleBounds(schedules);
  }

  const durationMinutes = schedules.length > 0
    ? Math.max(MIN_EVENT_MINUTES, durationForSchedules(mode, schedules))
    : input.durationMinutes;

  const event = await prisma.event.create({
    data: {
      organizerId: user.id,
      title: input.title,
      description: input.description,
      expectedAttendees: input.expectedAttendees,
      durationMinutes,
      scheduleMode: mode,
      ticketPrice: money(input.ticketPrice),
      vipTicketPrice: input.vipTicketPrice == null ? null : money(input.vipTicketPrice),
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      venueId: venue?.id ?? null,
      startsAt: venue && bounds ? bounds.startsAt : null,
      endsAt: venue && bounds ? bounds.endsAt : null,
      status: venue ? "PENDING_APPROVAL" : "DRAFT",
      schedules: schedules.length > 0
        ? {
            create: schedules.map((entry, position) => ({
              startsAt: entry.startsAt,
              endsAt: entry.endsAt,
              position,
              venueId: venue?.id ?? null,
            })),
          }
        : undefined,
    },
    include: eventInclude,
  });
  return { ...event, ...deriveEventPhase(event) };
}

export async function updateEvent(user: AuthUser, id: string, input: UpdateEventInput) {
  const event = await getOwnEvent(user, id);
  if (!EDITABLE_STATUSES.includes(event.status as (typeof EDITABLE_STATUSES)[number])) {
    throw new AppError(409, "EVENT_LOCKED", "Only draft or rejected events can be edited");
  }

  const windowStart = input.windowStart ?? event.windowStart;
  const windowEnd = input.windowEnd ?? event.windowEnd;
  const duration = input.durationMinutes ?? event.durationMinutes;
  if (windowStart && windowEnd && windowEnd.getTime() - windowStart.getTime() < duration * MINUTE_MS) {
    throw new AppError(422, "INVALID_WINDOW", "The preferred window is shorter than the event");
  }

  const nextMode = input.scheduleMode ?? event.scheduleMode;
  const nextSchedules = input.schedules ? sortSchedules(input.schedules) : null;
  if (nextSchedules) {
    assertModeShape(nextMode, nextSchedules);
  } else if (input.scheduleMode) {
    assertModeShape(nextMode, event.schedules);
  }
  const nextDuration = nextSchedules
    ? Math.max(MIN_EVENT_MINUTES, durationForSchedules(nextMode, nextSchedules))
    : input.durationMinutes;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.event.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        expectedAttendees: input.expectedAttendees,
        durationMinutes: nextDuration,
        scheduleMode: nextMode,
        ticketPrice: input.ticketPrice === undefined ? undefined : money(input.ticketPrice),
        vipTicketPrice:
          input.vipTicketPrice === undefined ? undefined : input.vipTicketPrice === null ? null : money(input.vipTicketPrice),
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        // Editing a rejected event sends it back to draft.
        ...(event.status === "REJECTED" ? { status: "DRAFT" as const, rejectionReason: null } : {}),
      },
    });
    if (nextSchedules) {
      await tx.eventSchedule.deleteMany({ where: { eventId: id } });
      await tx.eventSchedule.createMany({
        data: nextSchedules.map((entry, position) => ({
          eventId: id,
          startsAt: entry.startsAt,
          endsAt: entry.endsAt,
          position,
          venueId: null,
        })),
      });
    }
    return tx.event.findUniqueOrThrow({ where: { id }, include: eventInclude });
  });
  return { ...updated, ...deriveEventPhase(updated) };
}

export async function scheduleEvent(user: AuthUser, id: string, input: ScheduleEventInput) {
  const event = await getOwnEvent(user, id);
  if (!EDITABLE_STATUSES.includes(event.status as (typeof EDITABLE_STATUSES)[number])) {
    throw new AppError(409, "EVENT_LOCKED", "Only draft or rejected events can be scheduled");
  }

  const venue = await loadVenueForScheduling(input.venueId);

  const durationMs = event.durationMinutes * MINUTE_MS;
  let requested: ScheduleEntry[];
  if (input.schedules) {
    requested = input.schedules;
  } else if (input.startsAt) {
    requested = [{ startsAt: input.startsAt, endsAt: new Date(input.startsAt.getTime() + durationMs) }];
  } else if (event.schedules.length > 0) {
    requested = event.schedules.map((entry) => ({ startsAt: entry.startsAt, endsAt: entry.endsAt }));
  } else {
    throw new AppError(422, "SCHEDULE_REQUIRED", "Choose at least one start and end time");
  }

  assertModeShape(event.scheduleMode, requested);
  const busy = await loadBusy([venue.id]);
  const schedules = assertValidSchedules(requested, venue, busy.get(venue.id) ?? [], event.expectedAttendees);
  const bounds = scheduleBounds(schedules);
  const durationMinutes = Math.max(MIN_EVENT_MINUTES, durationForSchedules(event.scheduleMode, schedules));

  await prisma.$transaction(async (tx) => {
    const result = await tx.event.updateMany({
      where: { id, status: { in: [...EDITABLE_STATUSES] } },
      data: {
        venueId: venue.id,
        startsAt: bounds.startsAt,
        endsAt: bounds.endsAt,
        durationMinutes,
        status: "PENDING_APPROVAL",
        rejectionReason: null,
      },
    });
    if (result.count === 0) {
      throw new AppError(409, "EVENT_LOCKED", "This event can no longer be scheduled");
    }
    await tx.eventSchedule.deleteMany({ where: { eventId: id } });
    await tx.eventSchedule.createMany({
      data: schedules.map((entry, position) => ({
        eventId: id,
        venueId: venue.id,
        startsAt: entry.startsAt,
        endsAt: entry.endsAt,
        position,
      })),
    });
  });
  return getEvent(user, id);
}

/**
 * Finds a venue and time for several draft events at once using the CSP
 * solver. Either every event gets a valid slot or nothing is changed.
 */
export async function autoScheduleEvents(user: AuthUser, input: AutoScheduleInput) {
  const events = await prisma.event.findMany({ where: { id: { in: input.eventIds }, organizerId: user.id } });
  if (events.length !== input.eventIds.length) {
    throw new AppError(404, "NOT_FOUND", "One or more events were not found");
  }
  if (events.some((event) => !EDITABLE_STATUSES.includes(event.status as (typeof EDITABLE_STATUSES)[number]))) {
    throw new AppError(409, "EVENT_LOCKED", "Only draft or rejected events can be scheduled");
  }
  if (events.some((event) => event.scheduleMode !== "SINGLE")) {
    throw new AppError(
      422,
      "AUTO_SCHEDULE_UNSUPPORTED",
      "Automatic scheduling is only available for single-day events. Pick a venue manually for multi-day or recurring events.",
    );
  }

  const now = Date.now();
  const earliest = ceilToStep(now, SLOT_STEP_MS);
  const venues = await prisma.venue.findMany({
    where: { isActive: true },
    include: {
      availability: { where: { endsAt: { gt: new Date(now) } } },
      specialHours: { where: { endsAt: { gt: new Date(now) } } },
      closures: { where: { endsAt: { gt: new Date(now) } } },
    },
  });
  const busy = await loadBusy(venues.map((venue) => venue.id));

  const result = solveSchedule(
    events.map((event) => ({
      id: event.id,
      attendees: event.expectedAttendees,
      durationMs: event.durationMinutes * MINUTE_MS,
      window: event.windowStart && event.windowEnd ? toInterval(event.windowStart, event.windowEnd) : undefined,
    })),
    venues.map((venue) => ({
      id: venue.id,
      capacity: venue.capacity,
      availability: mergeIntervals([
        ...venue.availability.map((window) => toInterval(window.startsAt, window.endsAt)),
        ...venue.specialHours.map((window) => toInterval(window.startsAt, window.endsAt)),
      ])
        .map((window) => ({ start: Math.max(window.start, earliest), end: window.end }))
        .filter((window) => window.end > window.start),
      busy: [
        ...(busy.get(venue.id) ?? []),
        ...venue.closures.map((closure) => toInterval(closure.startsAt, closure.endsAt)),
      ],
    })),
    { stepMs: SLOT_STEP_MS },
  );

  if (result.status !== "SOLVED") {
    throw new AppError(422, "NO_VALID_SCHEDULE", "No venue and time assignment satisfies every constraint", {
      reason: result.status,
      unschedulableEventIds: result.unschedulableEventIds,
      nodesExplored: result.nodesExplored,
    });
  }

  const venueNames = new Map(venues.map((venue) => [venue.id, venue.name]));
  const assignments = result.assignments.map((assignment) => ({
    eventId: assignment.eventId,
    venueId: assignment.venueId,
    venueName: venueNames.get(assignment.venueId) ?? "",
    startsAt: new Date(assignment.start).toISOString(),
    endsAt: new Date(assignment.end).toISOString(),
  }));

  if (input.dryRun) {
    return { applied: false, assignments, nodesExplored: result.nodesExplored };
  }

  await prisma.$transaction(async (tx) => {
    for (const assignment of result.assignments) {
      const updated = await tx.event.updateMany({
        where: { id: assignment.eventId, status: { in: [...EDITABLE_STATUSES] } },
        data: {
          venueId: assignment.venueId,
          startsAt: new Date(assignment.start),
          endsAt: new Date(assignment.end),
          status: "PENDING_APPROVAL",
          rejectionReason: null,
        },
      });
      if (updated.count === 0) {
        throw new AppError(409, "EVENT_LOCKED", "An event changed while scheduling. Try again.");
      }
      await tx.eventSchedule.deleteMany({ where: { eventId: assignment.eventId } });
      await tx.eventSchedule.create({
        data: {
          eventId: assignment.eventId,
          venueId: assignment.venueId,
          startsAt: new Date(assignment.start),
          endsAt: new Date(assignment.end),
          position: 0,
        },
      });
    }
  });

  const refreshed = await prisma.event.findMany({ where: { id: { in: input.eventIds } }, include: eventInclude });
  return { applied: true, assignments, nodesExplored: result.nodesExplored, events: await addSeatCounts(refreshed) };
}

export async function approveEvent(user: AuthUser, id: string) {
  await getManagedEvent(user, id);
  const result = await prisma.event.updateMany({
    where: { id, status: "PENDING_APPROVAL" },
    data: { status: "SCHEDULED", rejectionReason: null },
  });
  if (result.count === 0) {
    throw new AppError(409, "INVALID_STATE", "Only events waiting for approval can be approved");
  }
  return getEvent(user, id);
}

export async function rejectEvent(user: AuthUser, id: string, reason: string) {
  await getManagedEvent(user, id, "event:reject");
  await prisma.$transaction(async (tx) => {
    const result = await tx.event.updateMany({
      where: { id, status: "PENDING_APPROVAL" },
      // Clearing the slot frees the venue time immediately.
      data: { status: "REJECTED", rejectionReason: reason, venueId: null, startsAt: null, endsAt: null },
    });
    if (result.count === 0) {
      throw new AppError(409, "INVALID_STATE", "Only events waiting for approval can be rejected");
    }
    // Keep the proposed schedule for editing, but release the venue so the
    // per-occurrence database overlap constraint no longer blocks it.
    await tx.eventSchedule.updateMany({ where: { eventId: id }, data: { venueId: null } });
  });
  const event = await prisma.event.findUniqueOrThrow({ where: { id }, include: eventInclude });
  return { ...event, ...deriveEventPhase(event) };
}

export async function cancelEvent(user: AuthUser, id: string) {
  const event = await getStaffEvent(user, id);
  if (event.status === "CANCELLED") {
    throw new AppError(409, "INVALID_STATE", "This event is already cancelled");
  }
  if (isTerminal(event.status)) {
    throw new AppError(409, "INVALID_STATE", "A finished event cannot be cancelled");
  }
  if (event.startsAt && event.startsAt.getTime() <= Date.now() && event.status === "SCHEDULED") {
    throw new AppError(409, "EVENT_STARTED", "An event that has started cannot be cancelled");
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const paid = await tx.payment.findMany({
      where: { status: "PAID", booking: { eventId: id } },
      select: { id: true, amount: true },
    });
    await tx.event.update({ where: { id }, data: { status: "CANCELLED" } });
    await tx.eventSchedule.updateMany({ where: { eventId: id }, data: { venueId: null } });
    await tx.payment.updateMany({
      where: { status: "PAID", booking: { eventId: id } },
      data: { status: "REFUNDED", refundedAt: now },
    });
    if (paid.length > 0) {
      await tx.refund.createMany({
        data: paid.map((payment) => ({
          paymentId: payment.id,
          amount: payment.amount,
          reason: "Event cancelled",
          status: "SUCCEEDED" as const,
          providerRef: `SIM-REFUND-${payment.id}`,
          initiatedById: user.id,
          processedAt: now,
        })),
      });
    }
    await tx.ticket.updateMany({ where: { eventId: id, status: "VALID" }, data: { status: "CANCELLED" } });
    await tx.booking.updateMany({ where: { eventId: id, status: { not: "CANCELLED" } }, data: { status: "CANCELLED" } });
  });
  return getEvent(user, id);
}

/**
 * Records what actually happened after an event's slot has passed. Only the
 * organizer can finalise, and only once the end time has passed. "NOT_HELD"
 * refunds paid bookings and cancels seats; both outcomes void any tickets that
 * were never scanned.
 */
export async function finalizeEvent(user: AuthUser, id: string, input: FinalizeEventInput) {
  const event = await getStaffEvent(user, id, "event:finalize");
  if (event.status !== "SCHEDULED") {
    throw new AppError(409, "INVALID_STATE", "Only a scheduled event can be finalised");
  }
  if (!deriveEventPhase(event).canFinalize) {
    throw new AppError(409, "EVENT_NOT_ENDED", "The outcome can be confirmed once the event has ended");
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.event.updateMany({
      where: { id, status: "SCHEDULED" },
      data: {
        status: input.outcome,
        finalizedAt: now,
        finalizedById: user.id,
        outcomeNotes: input.notes ?? null,
      },
    });
    if (updated.count === 0) {
      throw new AppError(409, "INVALID_STATE", "The event changed while the outcome was being recorded");
    }
    await tx.ticket.updateMany({ where: { eventId: id, status: "VALID" }, data: { status: "CANCELLED" } });
    if (input.outcome === "NOT_HELD") {
      await tx.eventSchedule.updateMany({ where: { eventId: id }, data: { venueId: null } });
      const paid = await tx.payment.findMany({
        where: { status: "PAID", booking: { eventId: id } },
        select: { id: true, amount: true },
      });
      await tx.payment.updateMany({
        where: { status: "PAID", booking: { eventId: id } },
        data: { status: "REFUNDED", refundedAt: now },
      });
      if (paid.length > 0) {
        await tx.refund.createMany({
          data: paid.map((payment) => ({
            paymentId: payment.id,
            amount: payment.amount,
            reason: "Event not held",
            status: "SUCCEEDED" as const,
            providerRef: `SIM-REFUND-${payment.id}`,
            initiatedById: user.id,
            processedAt: now,
          })),
        });
      }
      await tx.booking.updateMany({
        where: { eventId: id, status: { not: "CANCELLED" } },
        data: { status: "CANCELLED" },
      });
    }
  });
  return getEvent(user, id);
}
