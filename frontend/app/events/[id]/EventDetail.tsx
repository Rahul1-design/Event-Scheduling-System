"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { EventForm } from "@/components/EventForm";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { formatDuration, formatMoney, formatRange } from "@/lib/format";
import { can } from "@/lib/permissions";
import type { EventItem } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

import { ApprovalPanel, BookPanel, BookingsPanel, FinalizePanel, SchedulePanel } from "./panels";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

function EventContent({ id }: { id: string }) {
  const { user, request } = useAuth();
  const query = useQuery<{ event: EventItem }>(`/events/${id}`);
  const [editing, setEditing] = useState(false);
  const cancel = useAction();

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

        return (
          <div className="flex flex-col gap-6">
            <PageHeader
              title={event.title}
              description={event.description ?? undefined}
              actions={
                <>
                  {editable ? <Button variant="secondary" onClick={() => setEditing((v) => !v)}>{editing ? "Close editor" : "Edit details"}</Button> : null}
                  {canCancel ? (
                    <Button
                      variant="danger"
                      pending={cancel.pending}
                      onClick={() => {
                        if (!window.confirm("Cancel this event? Bookings will be cancelled and paid tickets refunded.")) return;
                        void cancel.run(() => request(`/events/${id}/cancel`, { method: "POST" })).then((ok) => ok && reload());
                      }}
                    >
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
              <Card>
                <p className="text-sm text-muted">
                  {event.status === "COMPLETED"
                    ? "This event was confirmed as completed."
                    : "This event was marked as not held. Paid bookings were refunded and tickets cancelled."}
                  {event.outcomeNotes ? ` Notes: ${event.outcomeNotes}` : ""}
                </p>
              </Card>
            ) : null}
            <Card>
              <div className="mb-3"><StatusBadge status={event.phase} /></div>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Fact label="When">{formatRange(event.startsAt, event.endsAt)}</Fact>
                <Fact label="Where">{event.venue ? `${event.venue.name}, ${event.venue.city}` : "Not scheduled yet"}</Fact>
                <Fact label="Duration">{formatDuration(event.durationMinutes)}</Fact>
                <Fact label="Seats">{event.seatsAvailable !== null ? `${event.seatsAvailable} of ${event.venue?.capacity ?? 0} available` : `${event.expectedAttendees} expected`}</Fact>
                <Fact label="Tickets">
                  {formatMoney(event.ticketPrice)}
                  {event.vipTicketPrice ? ` (VIP ${formatMoney(event.vipTicketPrice)})` : ""}
                </Fact>
                <Fact label="Organizer">{event.organizer.name}</Fact>
              </dl>
            </Card>

            {editable && editing ? (
              <Card>
                <SectionTitle>Edit event</SectionTitle>
                <EventForm
                  initial={event}
                  submitLabel="Save changes"
                  onCancel={() => setEditing(false)}
                  onSubmit={async (values) => {
                    await request(`/events/${id}`, { method: "PATCH", body: values });
                    setEditing(false);
                    reload();
                  }}
                />
              </Card>
            ) : null}

            {editable ? <SchedulePanel event={event} onDone={reload} /> : null}
            {isOrganizer && event.status === "PENDING_APPROVAL" ? (
              <Card>
                <p className="text-sm text-muted">Your request is with the venue manager. You will see the result here once they respond.</p>
              </Card>
            ) : null}
            {isManager && event.status === "PENDING_APPROVAL" ? <ApprovalPanel event={event} onDone={reload} /> : null}
            {canFinalize ? <FinalizePanel event={event} onDone={reload} /> : null}
            {(isOrganizer || isManager) && event.status === "SCHEDULED" ? <BookingsPanel event={event} onChange={reload} /> : null}
            {user?.role === "ATTENDEE" && event.status === "SCHEDULED" ? <BookPanel event={event} /> : null}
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
