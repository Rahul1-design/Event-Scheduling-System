import { env } from "../../config/env";
import type { AuthUser } from "../../lib/authUser";
import { AppError, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { readTicketCode } from "../../lib/ticketCode";
import type { VerifyTicketInput } from "./schemas";

const ticketInclude = {
  event: { select: { id: true, title: true, startsAt: true, endsAt: true, status: true, venue: { select: { name: true, city: true } } } },
  booking: { select: { id: true, tier: true, seats: true } },
} as const;

export async function listMyTickets(user: AuthUser) {
  return prisma.ticket.findMany({
    where: { booking: { attendeeId: user.id } },
    include: ticketInclude,
    orderBy: [{ event: { startsAt: "asc" } }, { createdAt: "asc" }],
  });
}

export async function getMyTicket(user: AuthUser, id: string) {
  const ticket = await prisma.ticket.findFirst({
    where: { id, booking: { attendeeId: user.id } },
    include: ticketInclude,
  });
  if (!ticket) throw notFound("Ticket");
  return ticket;
}

export type VerifyOutcome = "CHECKED_IN" | "VALID" | "ALREADY_USED" | "CANCELLED" | "INVALID";

/**
 * Verifies an e-ticket at the door. The HMAC signature is checked first so
 * forged codes never reach the database; check-in is a single guarded update so
 * a ticket cannot be admitted twice, even if two scanners read it at once.
 */
export async function verifyTicket(user: AuthUser, input: VerifyTicketInput) {
  const parsed = readTicketCode(input.code, env.TICKET_SIGNING_SECRET);
  if (!parsed.ok) return { result: "INVALID" as VerifyOutcome };

  const ticket = await prisma.ticket.findUnique({
    where: { id: parsed.ticketId },
    include: {
      event: {
        select: { id: true, title: true, status: true, startsAt: true, organizerId: true, venue: { select: { name: true, managerId: true } } },
      },
      booking: { select: { tier: true, attendee: { select: { name: true } } } },
    },
  });
  if (!ticket) return { result: "INVALID" as VerifyOutcome };

  const allowed =
    (user.role === "EVENT_ORGANIZER" && ticket.event.organizerId === user.id) ||
    (user.role === "VENUE_MANAGER" && ticket.event.venue?.managerId === user.id);
  if (!allowed) {
    throw new AppError(403, "FORBIDDEN", "This ticket is for an event you do not manage");
  }

  const summary = {
    ticketId: ticket.id,
    eventTitle: ticket.event.title,
    venueName: ticket.event.venue?.name ?? null,
    startsAt: ticket.event.startsAt,
    attendeeName: ticket.booking.attendee.name,
    tier: ticket.booking.tier,
    usedAt: ticket.usedAt,
  };

  if (ticket.status === "CANCELLED" || ticket.event.status === "CANCELLED") {
    return { result: "CANCELLED" as VerifyOutcome, ticket: summary };
  }
  if (ticket.status === "USED") {
    return { result: "ALREADY_USED" as VerifyOutcome, ticket: summary };
  }
  if (!input.checkIn) {
    return { result: "VALID" as VerifyOutcome, ticket: summary };
  }

  const usedAt = new Date();
  const updated = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: "VALID" },
    data: { status: "USED", usedAt },
  });
  if (updated.count === 0) {
    return { result: "ALREADY_USED" as VerifyOutcome, ticket: summary };
  }
  return { result: "CHECKED_IN" as VerifyOutcome, ticket: { ...summary, usedAt } };
}
