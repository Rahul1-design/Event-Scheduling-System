import { notFound } from "../../lib/errors";
import type { AuthUser } from "../../lib/authUser";
import { prisma } from "../../lib/prisma";
import type { Capability } from "../../policy/permissions";
import { eventResource } from "../../policy/permissions";
import { assertCan, can } from "../../policy/policy";

export const eventInclude = {
  venue: { select: { id: true, name: true, city: true, capacity: true, managerId: true } },
  organizer: { select: { id: true, name: true } },
  schedules: { orderBy: { startsAt: "asc" as const } },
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
  assertCan(user, "event:update", eventResource(event), "You can only manage your own events");
  return event;
}

/** Event held at a venue the user manages. */
export async function getManagedEvent(
  user: AuthUser,
  id: string,
  capability: Extract<Capability, "event:approve" | "event:reject"> = "event:approve",
): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  assertCan(user, capability, eventResource(event), "This event is not at one of your venues");
  return event;
}

/** Event the user organizes, or one held at a venue they manage. */
export async function getStaffEvent(
  user: AuthUser,
  id: string,
  capability: Extract<
    Capability,
    "event:cancel" | "event:finalize" | "booking:list" | "booking:process" | "booking:refund"
  > = "event:cancel",
): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  assertCan(user, capability, eventResource(event), "You do not have access to this event");
  return event;
}

/** Event the user may view. Attendees only see scheduled events. */
export async function getVisibleEvent(user: AuthUser, id: string): Promise<LoadedEvent> {
  const event = await loadEvent(id);
  const allowed =
    can(user, "event:view", eventResource(event)) && (user.role !== "ATTENDEE" || event.status === "SCHEDULED");
  if (!allowed) throw notFound("Event");
  return event;
}
