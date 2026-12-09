import type { Prisma } from "@prisma/client";
import { findConflicts } from "../../algorithms";
import type { AuthUser } from "../../lib/authUser";
import { AppError, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { toInterval } from "../../lib/time";
import type { Capability } from "../../policy/permissions";
import { venueResource } from "../../policy/permissions";
import { assertCan } from "../../policy/policy";
import type { AvailabilityInput, CreateVenueInput, ListVenuesQuery, UpdateVenueInput } from "./schemas";

export const ACTIVE_EVENT_STATUSES = ["PENDING_APPROVAL", "SCHEDULED"] as const;

async function getOwnedVenue(
  user: AuthUser,
  id: string,
  capability: Extract<Capability, "venue:update" | "venue:delete" | "venue:availability"> = "venue:update",
) {
  const venue = await prisma.venue.findUnique({ where: { id } });
  if (!venue) throw notFound("Venue");
  assertCan(user, capability, venueResource(venue), "You can only manage your own venues");
  return venue;
}

export async function listVenues(user: AuthUser, query: ListVenuesQuery) {
  const where: Prisma.VenueWhereInput = {};
  if (user.role === "VENUE_MANAGER" && query.mine) {
    where.managerId = user.id;
  } else {
    where.isActive = true;
  }
  if (query.city) where.city = { contains: query.city, mode: "insensitive" };
  if (query.minCapacity) where.capacity = { gte: query.minCapacity };

  const venues = await prisma.venue.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { manager: { select: { id: true, name: true } } },
  });
  return venues;
}

export async function getVenue(user: AuthUser, id: string) {
  const venue = await prisma.venue.findUnique({
    where: { id },
    include: {
      manager: { select: { id: true, name: true } },
      availability: { where: { endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } },
    },
  });
  if (!venue || (!venue.isActive && venue.managerId !== user.id)) {
    throw notFound("Venue");
  }
  return venue;
}

export async function createVenue(user: AuthUser, input: CreateVenueInput) {
  return prisma.venue.create({ data: { ...input, managerId: user.id } });
}

export async function updateVenue(user: AuthUser, id: string, input: UpdateVenueInput) {
  await getOwnedVenue(user, id);

  if (input.capacity !== undefined) {
    const tooBig = await prisma.event.count({
      where: {
        venueId: id,
        status: { in: [...ACTIVE_EVENT_STATUSES] },
        expectedAttendees: { gt: input.capacity },
      },
    });
    if (tooBig > 0) {
      throw new AppError(409, "CAPACITY_CONFLICT", "Active events at this venue need more seats than the new capacity");
    }
  }
  return prisma.venue.update({ where: { id }, data: input });
}

export async function deleteVenue(user: AuthUser, id: string): Promise<void> {
  await getOwnedVenue(user, id, "venue:delete");
  const eventCount = await prisma.event.count({ where: { venueId: id } });
  if (eventCount > 0) {
    throw new AppError(409, "VENUE_IN_USE", "This venue has events. Deactivate it instead of deleting it.");
  }
  await prisma.venue.delete({ where: { id } });
}

export async function listAvailability(user: AuthUser, venueId: string) {
  await getVenue(user, venueId);
  return prisma.venueAvailability.findMany({
    where: { venueId, endsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
  });
}

export async function addAvailability(user: AuthUser, venueId: string, input: AvailabilityInput) {
  await getOwnedVenue(user, venueId, "venue:availability");
  if (input.endsAt.getTime() <= Date.now()) {
    throw new AppError(422, "INVALID_WINDOW", "An availability window must end in the future");
  }

  const existing = await prisma.venueAvailability.findMany({ where: { venueId } });
  const clashes = findConflicts(
    toInterval(input.startsAt, input.endsAt),
    existing.map((window) => ({ ...toInterval(window.startsAt, window.endsAt), id: window.id })),
  );
  if (clashes.length > 0) {
    throw new AppError(409, "AVAILABILITY_OVERLAP", "This window overlaps an availability window you already published");
  }
  return prisma.venueAvailability.create({
    data: { venueId, startsAt: input.startsAt, endsAt: input.endsAt },
  });
}

export async function removeAvailability(user: AuthUser, venueId: string, availabilityId: string): Promise<void> {
  await getOwnedVenue(user, venueId, "venue:availability");
  const window = await prisma.venueAvailability.findFirst({ where: { id: availabilityId, venueId } });
  if (!window) throw notFound("Availability window");

  const booked = await prisma.event.count({
    where: {
      venueId,
      status: { in: [...ACTIVE_EVENT_STATUSES] },
      startsAt: { lt: window.endsAt },
      endsAt: { gt: window.startsAt },
    },
  });
  if (booked > 0) {
    throw new AppError(409, "WINDOW_IN_USE", "Events are scheduled inside this window. Reject or cancel them first.");
  }
  await prisma.venueAvailability.delete({ where: { id: availabilityId } });
}

/**
 * Published windows plus the busy time already taken at a venue. Busy time is
 * anonymised (no titles or organizers) so organizers can see what is free
 * without learning about other people's events.
 */
export async function getVenueSchedule(user: AuthUser, venueId: string) {
  await getVenue(user, venueId);
  const now = new Date();
  const [availability, events] = await Promise.all([
    prisma.venueAvailability.findMany({
      where: { venueId, endsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
      select: { id: true, startsAt: true, endsAt: true },
    }),
    prisma.event.findMany({
      where: { venueId, status: { in: [...ACTIVE_EVENT_STATUSES] }, endsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
      select: { startsAt: true, endsAt: true },
    }),
  ]);
  return { availability, busy: events };
}
