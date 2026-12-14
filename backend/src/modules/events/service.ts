import { Prisma } from "@prisma/client";
import { solveSchedule, type TimeInterval } from "../../algorithms";
import { deriveEventPhase, isTerminal, type LifecycleView } from "../../domain/eventLifecycle";
import type { AuthUser } from "../../lib/authUser";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { ceilToStep, MINUTE_MS, toInterval } from "../../lib/time";
import { ACTIVE_EVENT_STATUSES } from "../venues/service";
import { eventInclude, getManagedEvent, getOwnEvent, getStaffEvent, getVisibleEvent } from "./access";
import { checkSlot } from "./rules";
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

/** Time already taken by active events, grouped by venue. */
async function loadBusy(venueIds: string[]): Promise<Map<string, TimeInterval[]>> {
  const busy = new Map<string, TimeInterval[]>();
  if (venueIds.length === 0) return busy;
  const events = await prisma.event.findMany({
    where: {
      venueId: { in: venueIds },
      status: { in: [...ACTIVE_EVENT_STATUSES] },
      endsAt: { gt: new Date() },
    },
    select: { venueId: true, startsAt: true, endsAt: true },
  });
  for (const event of events) {
    if (!event.venueId || !event.startsAt || !event.endsAt) continue;
    const list = busy.get(event.venueId) ?? [];
    list.push(toInterval(event.startsAt, event.endsAt));
    busy.set(event.venueId, list);
  }
  return busy;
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
  const event = await prisma.event.create({
    data: {
      organizerId: user.id,
      title: input.title,
      description: input.description,
      expectedAttendees: input.expectedAttendees,
      durationMinutes: input.durationMinutes,
      ticketPrice: money(input.ticketPrice),
      vipTicketPrice: input.vipTicketPrice == null ? null : money(input.vipTicketPrice),
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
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

  const updated = await prisma.event.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      expectedAttendees: input.expectedAttendees,
      durationMinutes: input.durationMinutes,
      ticketPrice: input.ticketPrice === undefined ? undefined : money(input.ticketPrice),
      vipTicketPrice:
        input.vipTicketPrice === undefined ? undefined : input.vipTicketPrice === null ? null : money(input.vipTicketPrice),
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      // Editing a rejected event sends it back to draft.
      ...(event.status === "REJECTED" ? { status: "DRAFT" as const, rejectionReason: null } : {}),
    },
    include: eventInclude,
  });
  return { ...updated, ...deriveEventPhase(updated) };
}

export async function scheduleEvent(user: AuthUser, id: string, input: ScheduleEventInput) {
  const event = await getOwnEvent(user, id);
  if (!EDITABLE_STATUSES.includes(event.status as (typeof EDITABLE_STATUSES)[number])) {
    throw new AppError(409, "EVENT_LOCKED", "Only draft or rejected events can be scheduled");
  }

  const venue = await prisma.venue.findUnique({
    where: { id: input.venueId },
    include: { availability: { where: { endsAt: { gt: new Date() } } } },
  });
  if (!venue) throw new AppError(404, "NOT_FOUND", "Venue not found");

  const busy = await loadBusy([venue.id]);
  const durationMs = event.durationMinutes * MINUTE_MS;
  const violation = checkSlot({
    now: Date.now(),
    start: input.startsAt.getTime(),
    durationMs,
    attendees: event.expectedAttendees,
    venue: {
      isActive: venue.isActive,
      capacity: venue.capacity,
      availability: venue.availability.map((window) => toInterval(window.startsAt, window.endsAt)),
      busy: busy.get(venue.id) ?? [],
    },
  });
  if (violation) {
    throw new AppError(violation.status, violation.code, violation.message, violation.details);
  }

  const result = await prisma.event.updateMany({
    where: { id, status: { in: [...EDITABLE_STATUSES] } },
    data: {
      venueId: venue.id,
      startsAt: input.startsAt,
      endsAt: new Date(input.startsAt.getTime() + durationMs),
      status: "PENDING_APPROVAL",
      rejectionReason: null,
    },
  });
  if (result.count === 0) {
    throw new AppError(409, "EVENT_LOCKED", "This event can no longer be scheduled");
  }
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

  const now = Date.now();
  const earliest = ceilToStep(now, SLOT_STEP_MS);
  const venues = await prisma.venue.findMany({
    where: { isActive: true },
    include: { availability: { where: { endsAt: { gt: new Date(now) } } } },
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
      availability: venue.availability
        .map((window) => ({ start: Math.max(window.startsAt.getTime(), earliest), end: window.endsAt.getTime() }))
        .filter((window) => window.end > window.start),
      busy: busy.get(venue.id) ?? [],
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
  const result = await prisma.event.updateMany({
    where: { id, status: "PENDING_APPROVAL" },
    // Clearing the slot frees the venue time immediately.
    data: { status: "REJECTED", rejectionReason: reason, venueId: null, startsAt: null, endsAt: null },
  });
  if (result.count === 0) {
    throw new AppError(409, "INVALID_STATE", "Only events waiting for approval can be rejected");
  }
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
