import { AppError, notFound } from "../../lib/errors";
import type { AuthUser } from "../../lib/authUser";
import { prisma } from "../../lib/prisma";

export const eventInclude = {
  venue: { select: { id: true, name: true, city: true, capacity: true, managerId: true } },
  organizer: { select: { id: true, name: true } },
} as const;

async function loadEvent(id: string) {
  const event = await prisma.event.findUnique({ where: { id }, include: eventInclude });
  if (!event) throw notFound("Event");
  return event;
}

export type LoadedEvent = Awaited<ReturnType<typeof loadEvent>>;

/** Event the user organizes. */
export async function getOwnEvent(user: AuthUser, id: string): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  if (event.organizerId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "You can only manage your own events");
  }
  return event;
}

/** Event held at a venue the user manages. */
export async function getManagedEvent(user: AuthUser, id: string): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  if (!event.venue || event.venue.managerId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "This event is not at one of your venues");
  }
  return event;
}

/** Event the user organizes, or one held at a venue they manage. */
export async function getStaffEvent(user: AuthUser, id: string): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  const isOrganizer = user.role === "EVENT_ORGANIZER" && event.organizerId === user.id;
  const isManager = user.role === "VENUE_MANAGER" && event.venue?.managerId === user.id;
  if (!isOrganizer && !isManager) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this event");
  }
  return event;
}

/** Event the user may view. Attendees only see scheduled events. */
export async function getVisibleEvent(user: AuthUser, id: string): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  const allowed =
    (user.role === "EVENT_ORGANIZER" && event.organizerId === user.id) ||
    (user.role === "VENUE_MANAGER" && event.venue?.managerId === user.id) ||
    (user.role === "ATTENDEE" && event.status === "SCHEDULED");
  if (!allowed) throw notFound("Event");
  return event;
}
