import type { AuthUser } from "../../lib/authUser";
import { prisma } from "../../lib/prisma";

async function adminDashboard() {
  const now = new Date();
  const [users, activeUsers, venues, upcomingEvents] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.venue.count(),
    prisma.event.count({ where: { status: "SCHEDULED", startsAt: { gt: now } } }),
  ]);
  return { role: "ADMIN" as const, stats: { users, activeUsers, venues, upcomingEvents } };
}

async function managerDashboard(user: AuthUser) {
  const now = new Date();
  const [venues, pendingApprovals, upcomingEvents, ticketsCheckedIn, pendingRequests] = await Promise.all([
    prisma.venue.count({ where: { managerId: user.id } }),
    prisma.event.count({ where: { status: "PENDING_APPROVAL", venue: { managerId: user.id } } }),
    prisma.event.count({ where: { status: "SCHEDULED", startsAt: { gt: now }, venue: { managerId: user.id } } }),
    prisma.ticket.count({ where: { status: "USED", event: { venue: { managerId: user.id } } } }),
    prisma.event.findMany({
      where: { status: "PENDING_APPROVAL", venue: { managerId: user.id } },
      include: { organizer: { select: { name: true } }, venue: { select: { name: true } } },
      orderBy: { startsAt: "asc" },
      take: 5,
    }),
  ]);
  return { role: "VENUE_MANAGER" as const, stats: { venues, pendingApprovals, upcomingEvents, ticketsCheckedIn }, pendingRequests };
}

async function organizerDashboard(user: AuthUser) {
  const now = new Date();
  const [statusCounts, revenue, seats, bookingsToProcess, upcoming] = await Promise.all([
    prisma.event.groupBy({ by: ["status"], where: { organizerId: user.id }, _count: { _all: true } }),
    prisma.payment.aggregate({ where: { status: "PAID", booking: { event: { organizerId: user.id } } }, _sum: { amount: true } }),
    prisma.booking.aggregate({ where: { status: "CONFIRMED", event: { organizerId: user.id } }, _sum: { seats: true } }),
    prisma.booking.count({ where: { status: { in: ["PENDING", "WAITLISTED"] }, event: { organizerId: user.id, status: "SCHEDULED" } } }),
    prisma.event.findMany({
      where: { organizerId: user.id, status: "SCHEDULED", startsAt: { gt: now } },
      include: { venue: { select: { name: true, capacity: true } } },
      orderBy: { startsAt: "asc" },
      take: 5,
    }),
  ]);
  const byStatus = Object.fromEntries(statusCounts.map((row) => [row.status, row._count._all]));
  return {
    role: "EVENT_ORGANIZER" as const,
    stats: {
      drafts: byStatus.DRAFT ?? 0,
      pendingApproval: byStatus.PENDING_APPROVAL ?? 0,
      scheduled: byStatus.SCHEDULED ?? 0,
      rejected: byStatus.REJECTED ?? 0,
      confirmedSeats: seats._sum.seats ?? 0,
      bookingsToProcess,
      revenue: revenue._sum.amount?.toString() ?? "0",
    },
    upcoming,
  };
}

async function attendeeDashboard(user: AuthUser) {
  const now = new Date();
  const [upcomingBookings, validTickets, paymentsDue, next] = await Promise.all([
    prisma.booking.count({ where: { attendeeId: user.id, status: { not: "CANCELLED" }, event: { startsAt: { gt: now } } } }),
    prisma.ticket.count({ where: { status: "VALID", booking: { attendeeId: user.id }, event: { startsAt: { gt: now } } } }),
    prisma.booking.count({
      where: { attendeeId: user.id, status: "CONFIRMED", payment: { status: { in: ["PENDING", "FAILED"] } }, event: { startsAt: { gt: now } } },
    }),
    prisma.booking.findFirst({
      where: { attendeeId: user.id, status: { in: ["CONFIRMED", "PENDING", "WAITLISTED"] }, event: { startsAt: { gt: now } } },
      include: { event: { select: { id: true, title: true, startsAt: true, venue: { select: { name: true, city: true } } } } },
      orderBy: { event: { startsAt: "asc" } },
    }),
  ]);
  return { role: "ATTENDEE" as const, stats: { upcomingBookings, validTickets, paymentsDue }, nextBooking: next };
}

export async function getDashboard(user: AuthUser) {
  if (user.role === "ADMIN") return adminDashboard();
  if (user.role === "VENUE_MANAGER") return managerDashboard(user);
  if (user.role === "EVENT_ORGANIZER") return organizerDashboard(user);
  return attendeeDashboard(user);
}
