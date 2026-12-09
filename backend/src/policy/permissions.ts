/**
 * Every action a user can take is described here as a capability. Routes and
 * services ask the policy whether a person has a capability; they never compare
 * role strings directly. Adding a role or changing who may do what is a change
 * to this file alone.
 */
export const capabilities = [
  // Events
  "event:view",
  "event:create",
  "event:update",
  "event:schedule",
  "event:approve",
  "event:reject",
  "event:cancel",
  "event:finalize",
  // Venues
  "venue:create",
  "venue:update",
  "venue:delete",
  "venue:availability",
  // Bookings
  "booking:create",
  "booking:list-own",
  "booking:pay",
  "booking:cancel-own",
  "booking:list",
  "booking:process",
  "booking:refund",
  // Tickets
  "ticket:list-own",
  "ticket:verify",
  // Accounts
  "user:view",
  "user:manage",
] as const;

export type Capability = (typeof capabilities)[number];

/**
 * A resource the caller may be acting on. Capabilities that are inherently tied
 * to ownership (for example editing an event) use this to decide whether a
 * person owns the thing they are touching.
 */
export type PolicyResource =
  | { kind: "event"; organizerId: string; venueManagerId: string | null }
  | { kind: "venue"; managerId: string };

export function eventResource(event: {
  organizerId: string;
  venue?: { managerId: string } | null;
}): PolicyResource {
  return { kind: "event", organizerId: event.organizerId, venueManagerId: event.venue?.managerId ?? null };
}

export function venueResource(venue: { managerId: string }): PolicyResource {
  return { kind: "venue", managerId: venue.managerId };
}
