"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { ConfirmDialog } from "@/components/Modal";
import { ErrorState } from "@/components/ErrorState";
import { EventForm } from "@/components/EventForm";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { formatDuration, formatMoney, formatRange, formatScheduleEntry } from "@/lib/format";
import { can } from "@/lib/permissions";
import { SCHEDULE_MODE_LABELS } from "@/lib/schedule";
import { useToast } from "@/lib/toast";
import type { EventItem } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

import { ApprovalPanel, BookPanel, BookingsPanel, FinalizePanel, SchedulePanel } from "./panels";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

function EventContent({ id }: { id: string }) {
  const { user, request } = useAuth();
  const { toast } = useToast();
  const query = useQuery<{ event: EventItem }>(`/events/${id}`);
  const [editing, setEditing] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const cancel = useAction();

  function confirmCancel() {
    void cancel
      .run(() => request(`/events/${id}/cancel`, { method: "POST" }), "Could not cancel event", "Event cancelled.")
      .then((ok) => {
        if (ok) {
          setCancelOpen(false);
          query.reload();
        }
      });
  }

  return (
    <Query query={query}>
      {({ event }) => {
        const isOrganizer = user?.role === "EVENT_ORGANIZER" && event.organizer.id === user.id;
        const isManager = user?.role === "VENUE_MANAGER" && event.venue?.managerId === user.id;
        const editable = isOrganizer && (event.status === "DRAFT" || event.status === "REJECTED");
        const finished = event.status === "COMPLETED" || event.status === "NOT_HELD" || event.status === "CANCELLED";
        const canCancel = can(user, "event:cancel") && !finished;
        const canFinalize = can(user, "event:finalize") && event.canFinalize;
        const reload = query.reload;
        const orderedSchedules = (event.schedules ?? [])
          .slice()
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
        const scheduleStart = event.startsAt ?? orderedSchedules[0]?.startsAt ?? null;
        const scheduleEnd = event.endsAt ?? orderedSchedules[orderedSchedules.length - 1]?.endsAt ?? null;

        return (
          <div className="flex flex-col gap-6">
            <PageHeader
              title={event.title}
              description={event.description ?? undefined}
              actions={
                <>
                  {editable ? (
                    <Button variant="secondary" onClick={() => setEditing((value) => !value)}>
                      {editing ? "Close editor" : "Edit details"}
                    </Button>
                  ) : null}
                  {canCancel ? (
                    <Button variant="danger" onClick={() => setCancelOpen(true)}>
                      Cancel event
                    </Button>
                  ) : null}
                </>
              }
            />
            {cancel.error ? <ErrorState message={cancel.error} /> : null}
            {event.status === "REJECTED" && event.rejectionReason ? (
              <ErrorState message={`The venue manager rejected this request: ${event.rejectionReason}. Edit the event or choose another slot.`} />
            ) : null}
            {event.status === "COMPLETED" || event.status === "NOT_HELD" ? (
              <Card className="border-ok/25 bg-ok-soft/50">
                <p className="text-sm leading-6 text-body">
                  {event.status === "COMPLETED"
                    ? "This event was confirmed as completed."
                    : "This event was marked as not held. Paid bookings were refunded and tickets cancelled."}
                  {event.outcomeNotes ? ` Notes: ${event.outcomeNotes}` : ""}
                </p>
              </Card>
            ) : null}

            <Card>
              <div className="mb-4"><StatusBadge status={event.phase} /></div>
              <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <Fact label="When">{formatRange(scheduleStart, scheduleEnd)}</Fact>
                <Fact label="Where">{event.venue ? `${event.venue.name}, ${event.venue.city}` : orderedSchedules.length > 0 ? "Venue not chosen yet" : "Not scheduled yet"}</Fact>
                <Fact label="Duration">{formatDuration(event.durationMinutes)}</Fact>
                <Fact label="Seats">{event.seatsAvailable !== null ? `${event.seatsAvailable} of ${event.venue?.capacity ?? 0} available` : `${event.expectedAttendees} expected`}</Fact>
                <Fact label="Tickets">
                  {formatMoney(event.ticketPrice)}
                  {event.vipTicketPrice ? ` (VIP ${formatMoney(event.vipTicketPrice)})` : ""}
                </Fact>
                <Fact label="Organizer">{event.organizer.name}</Fact>
              </dl>
            </Card>

            {orderedSchedules.length > 0 ? (
              <Card>
                <SectionTitle
                  action={
                    <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-muted">
                      {SCHEDULE_MODE_LABELS[event.scheduleMode ?? "SINGLE"]}
                    </span>
                  }
                >
                  {orderedSchedules.length === 1 ? "Schedule" : `Schedule (${orderedSchedules.length} sessions)`}
                </SectionTitle>
                {!event.venue ? (
                  <p className="mb-3 text-xs leading-5 text-muted">
                    These are the proposed sessions. They will occupy the venue only after you choose a venue and the manager approves them.
                  </p>
                ) : null}
                <ol className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-canvas/40">
                  {orderedSchedules.map((entry, index) => (
                    <li key={entry.id ?? `${entry.startsAt}-${index}`} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[0.65rem] font-semibold text-muted">
                        {index + 1}
                      </span>
                      <span className="text-ink">{formatScheduleEntry(entry.startsAt, entry.endsAt)}</span>
                    </li>
                  ))}
                </ol>
              </Card>
            ) : null}

            {editable && editing ? (
              <Card>
                <SectionTitle>Edit event</SectionTitle>
                <EventForm
                  initial={event}
                  allowVenue={false}
                  submitLabel="Save changes"
                  onCancel={() => setEditing(false)}
                  onSubmit={async (values) => {
                    await request(`/events/${id}`, { method: "PATCH", body: values });
                    toast("Event details updated.", "success");
                    setEditing(false);
                    reload();
                  }}
                />
              </Card>
            ) : null}

            {editable ? <SchedulePanel event={event} onDone={reload} /> : null}
            {isOrganizer && event.status === "PENDING_APPROVAL" ? (
              <Card className="border-caution/30">
                <p className="flex items-start gap-2.5 text-sm text-body">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-caution" aria-hidden />
                  Your request is with the venue manager. You will see the result here once they respond.
                </p>
              </Card>
            ) : null}
            {isManager && event.status === "PENDING_APPROVAL" ? <ApprovalPanel event={event} onDone={reload} /> : null}
            {canFinalize ? <FinalizePanel event={event} onDone={reload} /> : null}
            {(isOrganizer || isManager) && event.status === "SCHEDULED" ? <BookingsPanel event={event} onChange={reload} /> : null}
            {user?.role === "ATTENDEE" && event.status === "SCHEDULED" ? <BookPanel event={event} /> : null}

            <ConfirmDialog
              open={cancelOpen}
              onClose={() => {
                if (!cancel.pending) setCancelOpen(false);
              }}
              title="Cancel this event?"
              message="Bookings will be cancelled and paid tickets refunded. This cannot be undone."
              confirmLabel="Cancel event"
              cancelLabel="Keep event"
              variant="danger"
              pending={cancel.pending}
              onConfirm={confirmCancel}
            />
          </div>
        );
      }}
    </Query>
  );
}

export function EventDetail() {
  const params = useParams<{ id: string }>();
  return (
    <Protected>
      <EventContent id={params.id} />
    </Protected>
  );
}
