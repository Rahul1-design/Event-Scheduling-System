import type { AuthUser, RoleName } from "../lib/authUser";
import { AppError } from "../lib/errors";
import type { Capability, PolicyResource } from "./permissions";

const rolesByCapability: Record<Capability, readonly RoleName[]> = {
  "event:view": ["EVENT_ORGANIZER", "VENUE_MANAGER", "ATTENDEE"],
  "event:create": ["EVENT_ORGANIZER"],
  "event:update": ["EVENT_ORGANIZER"],
  "event:schedule": ["EVENT_ORGANIZER"],
  "event:approve": ["VENUE_MANAGER"],
  "event:reject": ["VENUE_MANAGER"],
  "event:cancel": ["EVENT_ORGANIZER", "VENUE_MANAGER"],
  "event:finalize": ["EVENT_ORGANIZER", "VENUE_MANAGER"],

  "venue:create": ["VENUE_MANAGER"],
  "venue:update": ["VENUE_MANAGER"],
  "venue:delete": ["VENUE_MANAGER"],
  "venue:availability": ["VENUE_MANAGER"],

  "booking:create": ["ATTENDEE"],
  "booking:list-own": ["ATTENDEE"],
  "booking:pay": ["ATTENDEE"],
  "booking:cancel-own": ["ATTENDEE"],
  "booking:list": ["EVENT_ORGANIZER", "VENUE_MANAGER"],
  "booking:process": ["EVENT_ORGANIZER", "VENUE_MANAGER"],
  "booking:refund": ["EVENT_ORGANIZER", "VENUE_MANAGER"],

  "ticket:list-own": ["ATTENDEE"],
  "ticket:verify": ["EVENT_ORGANIZER", "VENUE_MANAGER"],

  "user:view": ["ADMIN"],
  "user:manage": ["ADMIN"],
};

/** Role-level check. Use in route middleware when no resource is loaded yet. */
export function hasCapability(user: AuthUser, capability: Capability): boolean {
  return rolesByCapability[capability].includes(user.role);
}

function ownsEvent(user: AuthUser, resource: Extract<PolicyResource, { kind: "event" }>): boolean {
  return resource.organizerId === user.id;
}

function managesEventVenue(user: AuthUser, resource: Extract<PolicyResource, { kind: "event" }>): boolean {
  return resource.venueManagerId === user.id;
}

/**
 * Full check: role capability plus ownership for resource-scoped actions.
 * When no resource is supplied only the role-level check runs.
 */
export function can(user: AuthUser, capability: Capability, resource?: PolicyResource): boolean {
  if (!hasCapability(user, capability)) return false;
  if (!resource) return true;

  switch (capability) {
    case "event:update":
    case "event:schedule":
      return resource.kind === "event" && ownsEvent(user, resource);

    case "event:approve":
    case "event:reject":
      return resource.kind === "event" && managesEventVenue(user, resource);

    case "event:cancel":
    case "event:finalize":
    case "booking:list":
    case "booking:process":
    case "booking:refund":
    case "ticket:verify":
      return resource.kind === "event" && (ownsEvent(user, resource) || managesEventVenue(user, resource));

    case "event:view":
      if (user.role === "ATTENDEE") return resource.kind === "event";
      return resource.kind === "event" && (ownsEvent(user, resource) || managesEventVenue(user, resource));

    case "venue:update":
    case "venue:delete":
    case "venue:availability":
      return resource.kind === "venue" && resource.managerId === user.id;

    default:
      return true;
  }
}

export function assertCan(
  user: AuthUser,
  capability: Capability,
  resource?: PolicyResource,
  message = "You do not have permission to do this",
): void {
  if (!can(user, capability, resource)) {
    throw new AppError(403, "FORBIDDEN", message);
  }
}
