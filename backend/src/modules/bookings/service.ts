import { randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { allocateSeats } from "../../algorithms";
import { env } from "../../config/env";
import type { AuthUser } from "../../lib/authUser";
import { AppError, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createTicketCode } from "../../lib/ticketCode";
import { eventResource } from "../../policy/permissions";
import { can } from "../../policy/policy";
import { getStaffEvent } from "../events/access";
import type { CreateBookingInput, PayBookingInput } from "./schemas";

const bookingInclude = {
  event: {
    select: {
      id: true,
      title: true,
      status: true,
      startsAt: true,
      endsAt: true,
      organizerId: true,
      venue: { select: { id: true, name: true, city: true, managerId: true } },
    },
  },
  payment: true,
  tickets: { select: { id: true, code: true, status: true, usedAt: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.BookingInclude;

async function loadBooking(id: string) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw notFound("Booking");
  return booking;
}

type LoadedBooking = Awaited<ReturnType<typeof loadBooking>>;

async function loadOwnBooking(user: AuthUser, id: string): Promise<LoadedBooking> {
  const booking = await loadBooking(id);
  if (booking.attendeeId !== user.id) throw notFound("Booking");
  return booking;
}

export async function createBooking(user: AuthUser, input: CreateBookingInput) {
  const event = await prisma.event.findUnique({ where: { id: input.eventId }, include: { venue: true } });
  if (!event || event.status !== "SCHEDULED" || !event.venue || !event.startsAt) {
    throw notFound("Event");
  }
  if (event.startsAt.getTime() <= Date.now()) {
    throw new AppError(409, "EVENT_STARTED", "Booking is closed because the event has started");
  }
  if (input.seats > event.venue.capacity) {
    throw new AppError(422, "CAPACITY_EXCEEDED", "This venue does not have that many seats");
  }

  let unitPrice = event.ticketPrice;
  if (input.tier === "VIP") {
    if (event.vipTicketPrice === null) {
      throw new AppError(422, "VIP_UNAVAILABLE", "This event has no VIP tickets");
    }
    unitPrice = event.vipTicketPrice;
  }

  const existing = await prisma.booking.findFirst({
    where: { eventId: event.id, attendeeId: user.id, status: { not: "CANCELLED" } },
  });
  if (existing) {
    throw new AppError(409, "DUPLICATE_BOOKING", "You already have an active booking for this event");
  }

  const totalAmount = new Prisma.Decimal(unitPrice).mul(input.seats);
  return prisma.booking.create({
    data: {
      eventId: event.id,
      attendeeId: user.id,
      seats: input.seats,
      tier: input.tier,
      totalAmount,
      payment: {
        create: {
          amount: totalAmount,
          payeeId: event.organizerId,
          idempotencyKey: randomUUID(),
        },
      },
    },
    include: bookingInclude,
  });
}

export async function listMyBookings(user: AuthUser) {
  return prisma.booking.findMany({
    where: { attendeeId: user.id },
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function getBooking(user: AuthUser, id: string) {
  const booking = await loadBooking(id);
  if (booking.attendeeId === user.id) return booking;
  const isStaff = can(
    user,
    "booking:list",
    eventResource({ organizerId: booking.event.organizerId, venue: booking.event.venue }),
  );
  if (!isStaff) throw notFound("Booking");
  return booking;
}

/**
 * Serves queued requests (pending and waitlisted) in priority order using the
 * priority queue, confirming those that fit and waitlisting the rest. The event
 * row is locked so two concurrent runs cannot over-sell seats.
 */
export async function processBookings(eventId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId}::uuid FOR UPDATE`;

    const event = await tx.event.findUnique({
      where: { id: eventId },
      include: { venue: { select: { capacity: true } } },
    });
    if (!event || event.status !== "SCHEDULED" || !event.venue) {
      throw new AppError(409, "INVALID_STATE", "Bookings can only be processed for scheduled events");
    }

    const taken = await tx.booking.aggregate({
      where: { eventId, status: "CONFIRMED" },
      _sum: { seats: true },
    });
    const queued = await tx.booking.findMany({ where: { eventId, status: { in: ["PENDING", "WAITLISTED"] } } });

    const allocation = allocateSeats(
      queued.map((booking) => ({
        id: booking.id,
        seats: booking.seats,
        tier: booking.tier,
        requestedAt: booking.createdAt.getTime(),
      })),
      event.venue.capacity - (taken._sum.seats ?? 0),
    );

    const confirmedIds = allocation.confirmed.map((request) => request.id);
    const waitlistedIds = allocation.waitlisted.map((request) => request.id);
    if (confirmedIds.length > 0) {
      await tx.booking.updateMany({ where: { id: { in: confirmedIds } }, data: { status: "CONFIRMED" } });
    }
    if (waitlistedIds.length > 0) {
      await tx.booking.updateMany({ where: { id: { in: waitlistedIds } }, data: { status: "WAITLISTED" } });
    }
    return { confirmedIds, waitlistedIds, seatsRemaining: allocation.seatsRemaining };
  });
}

export async function processBookingsAsStaff(user: AuthUser, eventId: string) {
  await getStaffEvent(user, eventId, "booking:process");
  return processBookings(eventId);
}

export async function listBookingsForEvent(user: AuthUser, eventId: string) {
  await getStaffEvent(user, eventId, "booking:list");
  return prisma.booking.findMany({
    where: { eventId },
    include: { attendee: { select: { id: true, name: true, email: true } }, payment: true },
    orderBy: { createdAt: "asc" },
  });
}

/** Simulated payment: success issues one signed ticket per seat. */
export async function payBooking(user: AuthUser, id: string, input: PayBookingInput) {
  const booking = await loadOwnBooking(user, id);
  const payment = booking.payment;
  if (!payment) throw notFound("Payment");

  if (booking.status !== "CONFIRMED") {
    throw new AppError(409, "BOOKING_NOT_CONFIRMED", "Your booking must be confirmed before you can pay");
  }
  if (booking.event.status !== "SCHEDULED") {
    throw new AppError(409, "INVALID_STATE", "This event is no longer open for payment");
  }
  if (payment.status !== "PENDING" && payment.status !== "FAILED") {
    throw new AppError(409, "INVALID_STATE", `This booking is already ${payment.status.toLowerCase()}`);
  }

  if (input.outcome === "FAILURE") {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    return loadBooking(id);
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ["PENDING", "FAILED"] } },
      data: {
        status: "PAID",
        paidAt: new Date(),
        reference: `PAY-${randomBytes(6).toString("hex").toUpperCase()}`,
        rawPayload: { provider: "SIMULATED", outcome: "SUCCESS" },
      },
    });
    if (updated.count === 0) {
      throw new AppError(409, "INVALID_STATE", "This payment was already processed");
    }
    const tickets = Array.from({ length: booking.seats }, () => {
      const ticketId = randomUUID();
      return {
        id: ticketId,
        bookingId: booking.id,
        eventId: booking.eventId,
        code: createTicketCode(ticketId, env.TICKET_SIGNING_SECRET),
      };
    });
    await tx.ticket.createMany({ data: tickets });
  });
  return loadBooking(id);
}

/**
 * Cancels a booking, refunds a paid payment (as an auditable Refund row) and
 * voids unused tickets. The payer's money belongs to the event organizer, so a
 * refund records who initiated it — the organizer, or the attendee cancelling.
 */
async function cancelAndRefund(booking: LoadedBooking, initiatedById: string, reason: string): Promise<void> {
  if (booking.status === "CANCELLED") {
    throw new AppError(409, "INVALID_STATE", "This booking is already cancelled");
  }
  if (booking.tickets.some((ticket) => ticket.status === "USED")) {
    throw new AppError(409, "TICKET_USED", "A ticket from this booking has already been used");
  }
  if (booking.event.startsAt && booking.event.startsAt.getTime() <= Date.now()) {
    throw new AppError(409, "EVENT_STARTED", "The event has already started");
  }

  const wasConfirmed = booking.status === "CONFIRMED";
  const paidPayment = booking.payment?.status === "PAID" ? booking.payment : null;
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.booking.updateMany({
      where: { id: booking.id, status: { not: "CANCELLED" } },
      data: { status: "CANCELLED" },
    });
    if (updated.count === 0) {
      throw new AppError(409, "INVALID_STATE", "This booking is already cancelled");
    }
    if (paidPayment) {
      await tx.payment.update({
        where: { id: paidPayment.id },
        data: { status: "REFUNDED", refundedAt: now },
      });
      await tx.refund.create({
        data: {
          paymentId: paidPayment.id,
          amount: paidPayment.amount,
          reason,
          status: "SUCCEEDED",
          providerRef: `SIM-REFUND-${randomBytes(6).toString("hex").toUpperCase()}`,
          initiatedById,
          processedAt: now,
        },
      });
    }
    await tx.ticket.updateMany({ where: { bookingId: booking.id, status: "VALID" }, data: { status: "CANCELLED" } });
  });

  // Freed seats go to the waitlist in priority order.
  if (wasConfirmed) {
    await processBookings(booking.eventId).catch(() => undefined);
  }
}

export async function cancelBooking(user: AuthUser, id: string) {
  await cancelAndRefund(await loadOwnBooking(user, id), user.id, "Attendee cancelled");
  return loadBooking(id);
}

/** Organizer-only: refund a paid booking. The organizer is the payee. */
export async function refundBooking(user: AuthUser, id: string) {
  const booking = await loadBooking(id);
  await getStaffEvent(user, booking.eventId, "booking:refund");
  if (booking.payment?.status !== "PAID") {
    throw new AppError(409, "INVALID_STATE", "Only paid bookings can be refunded");
  }
  await cancelAndRefund(booking, user.id, "Refund by organizer");
  return loadBooking(id);
}
