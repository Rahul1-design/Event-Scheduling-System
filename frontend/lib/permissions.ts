import type { AuthUser, RoleName } from "./types";

/**
 * UI mirror of the backend capability catalogue. Use this instead of comparing
 * role strings so a role change only has to be made in one place per side.
 * The backend remains the source of truth; this only decides what to show.
 */
export type Capability =
  | "event:view"
  | "event:create"
  | "event:update"
  | "event:schedule"
  | "event:approve"
  | "event:reject"
  | "event:cancel"
  | "event:finalize"
  | "venue:create"
  | "venue:update"
  | "booking:create"
  | "booking:list-own"
  | "ticket:list-own"
  | "ticket:verify"
  | "user:view"
  | "user:manage";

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
  "booking:create": ["ATTENDEE"],
  "booking:list-own": ["ATTENDEE"],
  "ticket:list-own": ["ATTENDEE"],
  "ticket:verify": ["EVENT_ORGANIZER", "VENUE_MANAGER"],
  "user:view": ["ADMIN"],
  "user:manage": ["ADMIN"],
};

export function can(
  user: AuthUser | null | undefined,
  capability: Capability,
): boolean {
  return !!user && rolesByCapability[capability].includes(user.role);
}
