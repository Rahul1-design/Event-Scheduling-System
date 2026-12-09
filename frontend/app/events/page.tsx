"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SelectField } from "@/components/fields";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { ApiError, errorMessage } from "@/lib/api";
import { formatMoney, formatRange } from "@/lib/format";
import type { AutoScheduleAssignment, EventItem } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

function EventCard({ event }: { event: EventItem }) {
  return (
    <Link href={`/events/${event.id}`} className="block h-full rounded-xl border border-line bg-surface p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-semibold text-ink">{event.title}</h2>
        <StatusBadge status={event.phase} />
      </div>
      <p className="mt-1 text-sm text-muted">{formatRange(event.startsAt, event.endsAt)}</p>
      <p className="text-sm text-muted">{event.venue ? `${event.venue.name}, ${event.venue.city}` : "No venue yet"}</p>
      <p className="mt-3 text-sm text-ink">
        {formatMoney(event.ticketPrice)}
        {event.seatsAvailable !== null ? ` - ${event.seatsAvailable} of ${event.venue?.capacity ?? 0} seats left` : ` - ${event.expectedAttendees} expected`}
      </p>
      {event.status !== "SCHEDULED" || event.organizer ? <p className="text-xs text-muted">By {event.organizer.name}</p> : null}
    </Link>
  );
}

function AutoSchedulePanel({ drafts, onApplied }: { drafts: EventItem[]; onApplied: () => void }) {
  const { request } = useAuth();
  const [selected, setSelected] = useState<string[]>([]);
  const [proposal, setProposal] = useState<AutoScheduleAssignment[] | null>(null);
  const [failure, setFailure] = useState("");
  const find = useAction();
  const apply = useAction();

  const titles = new Map(drafts.map((d) => [d.id, d.title]));
  const toggle = (id: string) => {
    setProposal(null);
    setFailure("");
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  };

  async function findSlots() {
    setFailure("");
    try {
      const result = await request<{ assignments: AutoScheduleAssignment[] }>("/events/auto-schedule", {
        method: "POST",
        body: { eventIds: selected, dryRun: true },
      });
      setProposal(result.assignments);
    } catch (error) {
      setProposal(null);
      if (error instanceof ApiError && error.code === "NO_VALID_SCHEDULE") {
        const ids = (error.details as { unschedulableEventIds?: string[] } | undefined)?.unschedulableEventIds ?? [];
        setFailure(
          ids.length
            ? `No venue can host ${ids.map((id) => titles.get(id) ?? "an event").join(", ")}. Check its capacity, duration and preferred window against published venue availability.`
            : "These events cannot all fit together. Try fewer events, or widen their preferred time windows.",
        );
      } else {
        setFailure(errorMessage(error));
      }
    }
  }

  return (
    <Card>
      <SectionTitle>Find a venue and time automatically</SectionTitle>
      <p className="mb-3 text-sm text-muted">
        Select draft events. The scheduler searches every venue for a combination with no clashes that respects capacity, venue availability and your preferred windows.
      </p>
      <ul className="mb-4 flex flex-col gap-2">
        {drafts.map((event) => (
          <li key={event.id}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.includes(event.id)} onChange={() => toggle(event.id)} disabled={!selected.includes(event.id) && selected.length >= 10} />
              <span>{event.title}</span>
              <span className="text-muted">({event.expectedAttendees} people)</span>
            </label>
          </li>
        ))}
      </ul>
      {failure ? <ErrorState message={failure} /> : null}
      {find.error ? <ErrorState message={find.error} /> : null}
      {apply.error ? <ErrorState message={apply.error} /> : null}
      {proposal ? (
        <div className="mb-4 rounded-md border border-accent/30 bg-accent-soft p-3">
          <p className="mb-2 text-sm font-medium text-accent-strong">Proposed schedule</p>
          <ul className="flex flex-col gap-1 text-sm">
            {proposal.map((a) => (
              <li key={a.eventId}>
                <strong>{titles.get(a.eventId)}</strong>: {a.venueName}, {formatRange(a.startsAt, a.endsAt)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={selected.length === 0} pending={find.pending} onClick={() => void find.run(findSlots)} variant={proposal ? "secondary" : "primary"}>
          Find slots
        </Button>
        {proposal ? (
          <Button
            pending={apply.pending}
            onClick={() =>
              void apply
                .run(() => request("/events/auto-schedule", { method: "POST", body: { eventIds: selected, dryRun: false } }))
                .then((ok) => {
                  if (ok) {
                    setProposal(null);
                    setSelected([]);
                    onApplied();
                  }
                })
            }
          >
            Request approval for these slots
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function EventsContent() {
  const { user } = useAuth();
  const [status, setStatus] = useState("");
  const isOrganizer = user?.role === "EVENT_ORGANIZER";
  const isManager = user?.role === "VENUE_MANAGER";
  const query = useQuery<{ events: EventItem[] }>(`/events${isManager && status ? `?status=${status}` : ""}`);

  const title = isOrganizer ? "My events" : isManager ? "Events at your venues" : "Browse events";
  const description = isOrganizer
    ? "Create events, find a venue and time, and track approvals."
    : isManager
      ? "Approve or reject scheduling requests for your venues."
      : "Upcoming scheduled events you can book.";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={description} actions={isOrganizer ? <LinkButton href="/events/new">New event</LinkButton> : undefined} />
      {isManager ? (
        <div className="max-w-xs">
          <SelectField label="Show" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All events</option>
            <option value="PENDING_APPROVAL">Awaiting approval</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="NOT_HELD">Did not happen</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </SelectField>
        </div>
      ) : null}
      <Query query={query}>
        {({ events }) => {
          const drafts = events.filter((e) => e.status === "DRAFT" || e.status === "REJECTED");
          return (
            <>
              {isOrganizer && drafts.length > 0 ? <AutoSchedulePanel drafts={drafts} onApplied={query.reload} /> : null}
              {events.length === 0 ? (
                <EmptyState
                  title={isOrganizer ? "You have no events yet" : isManager ? "No events match" : "No events are open for booking"}
                  description={isOrganizer ? "Create your first event to start scheduling." : isManager ? "Requests for your venues will show up here." : "Check back soon, scheduled events will appear here."}
                  action={isOrganizer ? <LinkButton href="/events/new">Create an event</LinkButton> : undefined}
                />
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {events.map((event) => (
                    <li key={event.id}>
                      <EventCard event={event} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          );
        }}
      </Query>
    </div>
  );
}

export default function EventsPage() {
  return (
    <Protected>
      <EventsContent />
    </Protected>
  );
}
