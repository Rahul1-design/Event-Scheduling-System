import type { EventStatus } from "@prisma/client";

/**
 * Lifecycle phases shown to users. Workflow statuses are persisted on the
 * event; time-based phases are derived at read time so an event can never be
 * stuck showing "Scheduled" after its slot has passed.
 */
export const eventPhases = [
  "DRAFT",
  "PENDING_APPROVAL",
  "REJECTED",
  "CANCELLED",
  "SCHEDULED",
  "UPCOMING",
  "IN_PROGRESS",
  "AWAITING_OUTCOME",
  "COMPLETED",
  "NOT_HELD",
] as const;

export type EventPhase = (typeof eventPhases)[number];

export const finalOutcomes = ["COMPLETED", "NOT_HELD"] as const;

export type FinalOutcome = (typeof finalOutcomes)[number];

export interface LifecycleEvent {
  status: EventStatus;
  startsAt: Date | null;
  endsAt: Date | null;
}

export interface LifecycleView {
  /** What the user should see right now. */
  phase: EventPhase;
  /** The slot has passed but no outcome has been recorded yet. */
  outcomePending: boolean;
  /** A staff member may record the outcome now. */
  canFinalize: boolean;
}

/**
 * Derives the phase of an event at a point in time.
 *
 * - Terminal/workflow statuses are mirrored as-is.
 * - A scheduled event is UPCOMING before it starts, IN_PROGRESS while it runs,
 *   and AWAITING_OUTCOME once its end time has passed until someone confirms
 *   whether it was held.
 */
export function deriveEventPhase(
  event: LifecycleEvent,
  now: Date = new Date(),
): LifecycleView {
  if (event.status !== "SCHEDULED") {
    return { phase: event.status, outcomePending: false, canFinalize: false };
  }

  if (!event.startsAt || !event.endsAt) {
    return { phase: "UPCOMING", outcomePending: false, canFinalize: false };
  }

  const nowMs = now.getTime();
  if (nowMs < event.startsAt.getTime()) {
    return { phase: "UPCOMING", outcomePending: false, canFinalize: false };
  }
  if (nowMs < event.endsAt.getTime()) {
    return { phase: "IN_PROGRESS", outcomePending: false, canFinalize: false };
  }
  return { phase: "AWAITING_OUTCOME", outcomePending: true, canFinalize: true };
}

export function isTerminal(status: EventStatus): boolean {
  return (
    status === "CANCELLED" || status === "COMPLETED" || status === "NOT_HELD"
  );
}
