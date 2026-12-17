"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { EventCard } from "@/components/EventCard";
import { SelectField, TextField } from "@/components/fields";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { useAuth } from "@/lib/auth";
import { ApiError, errorMessage } from "@/lib/api";
import { formatRange } from "@/lib/format";
import type { AutoScheduleAssignment, EventItem } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

type SortKey = "soonest" | "price-asc" | "price-desc" | "seats";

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

  function findSlots() {
    setFailure("");
    void find.run(async () => {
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
          setFailure(errorMessage(error, "Could not find slots"));
        }
      }
    });
  }

  return (
    <Card>
      <SectionTitle>Find a venue and time automatically</SectionTitle>
      <p className="mb-4 text-sm leading-6 text-muted">
        Select draft events. The scheduler searches every venue for a combination with no clashes that respects capacity, venue availability and your preferred windows.
      </p>
      <ul className="mb-4 flex flex-col gap-2">
        {drafts.map((event) => (
          <li key={event.id}>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-canvas/40 px-3 py-2 text-sm transition-colors hover:border-accent has-checked:border-primary has-checked:bg-accent-soft">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--app-primary)]"
                checked={selected.includes(event.id)}
                onChange={() => toggle(event.id)}
                disabled={!selected.includes(event.id) && selected.length >= 10}
              />
              <span className="font-medium text-ink">{event.title}</span>
              <span className="text-muted">({event.expectedAttendees} people)</span>
            </label>
          </li>
        ))}
      </ul>
      {failure ? <div className="mb-4"><ErrorState message={failure} /></div> : null}
      {apply.error ? <div className="mb-4"><ErrorState message={apply.error} /></div> : null}
      {proposal ? (
        <div className="mb-4 rounded-xl border border-accent/30 bg-accent-soft p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-accent-strong">
            <Icon name="sparkles" className="h-4 w-4" />
            Proposed schedule
          </p>
          <ul className="flex flex-col gap-1.5 text-sm text-body">
            {proposal.map((assignment) => (
              <li key={assignment.eventId} className="flex items-start gap-2">
                <Icon name="check" className="mt-1 h-3.5 w-3.5 shrink-0 text-ok" />
                <span>
                  <strong className="font-semibold text-ink">{titles.get(assignment.eventId)}</strong>: {assignment.venueName}, {formatRange(assignment.startsAt, assignment.endsAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={selected.length === 0} pending={find.pending} onClick={findSlots} variant={proposal ? "secondary" : "primary"} className="gap-1.5">
          <Icon name="search" className="h-4 w-4" />
          Find slots
        </Button>
        {proposal ? (
          <Button
            pending={apply.pending}
            onClick={() =>
              void apply
                .run(
                  () => request("/events/auto-schedule", { method: "POST", body: { eventIds: selected, dryRun: false } }),
                  "Could not request those slots",
                  "Requests sent to venue managers.",
                )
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
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("soonest");
  const [availableOnly, setAvailableOnly] = useState(false);
  const isOrganizer = user?.role === "EVENT_ORGANIZER";
  const isManager = user?.role === "VENUE_MANAGER";
  const isAttendee = user?.role === "ATTENDEE";
  const query = useQuery<{ events: EventItem[] }>(`/events${isManager && status ? `?status=${status}` : ""}`);

  const title = isOrganizer ? "My events" : isManager ? "Events at your venues" : "Browse events";
  const description = isOrganizer
    ? "Create events, find a venue and time, and track approvals."
    : isManager
      ? "Approve or reject scheduling requests for your venues."
      : "Upcoming scheduled events you can book. Search, compare, and find your next event.";

  const hasFilters = Boolean(search || status || availableOnly || sort !== "soonest");

  function clearFilters() {
    setSearch("");
    setStatus("");
    setAvailableOnly(false);
    setSort("soonest");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={description} actions={isOrganizer ? <LinkButton href="/events/new" className="gap-1.5"><Icon name="plus" className="h-4 w-4" />New event</LinkButton> : undefined} />

      <div className={`card-surface grid gap-3 rounded-2xl p-3.5 sm:items-end sm:p-4 ${isAttendee || isManager ? "sm:grid-cols-[1fr_12rem_auto]" : "sm:grid-cols-[1fr_12rem]"}`}>
        <TextField
          label="Search"
          name="event-search"
          placeholder="Event title, venue, city or organizer"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SelectField label="Sort by" name="event-sort" value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
          <option value="soonest">Soonest first</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="seats">Most seats left</option>
        </SelectField>
        {isManager ? (
          <SelectField label="Status" name="status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All events</option>
            <option value="PENDING_APPROVAL">Awaiting approval</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="NOT_HELD">Did not happen</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </SelectField>
        ) : null}
        {isAttendee ? (
          <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-accent">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(event) => setAvailableOnly(event.target.checked)}
              className="h-4 w-4 accent-[var(--app-primary)]"
            />
            Seats available
          </label>
        ) : null}
      </div>

      <Query query={query}>
        {({ events }) => {
          const drafts = events.filter((e) => e.status === "DRAFT" || e.status === "REJECTED");
          const needle = search.trim().toLowerCase();
          const filtered = events
            .filter((event) => {
              if (availableOnly && event.seatsAvailable !== null && event.seatsAvailable <= 0) return false;
              if (!needle) return true;
              const haystack = [event.title, event.organizer.name, event.venue?.name, event.venue?.city].filter(Boolean).join(" ").toLowerCase();
              return haystack.includes(needle);
            })
            .sort((a, b) => {
              if (sort === "price-asc") return Number(a.ticketPrice) - Number(b.ticketPrice);
              if (sort === "price-desc") return Number(b.ticketPrice) - Number(a.ticketPrice);
              if (sort === "seats") return (b.seatsAvailable ?? 0) - (a.seatsAvailable ?? 0);
              return new Date(a.startsAt ?? 0).getTime() - new Date(b.startsAt ?? 0).getTime();
            });

          return (
            <>
              {isOrganizer && drafts.length > 0 ? <AutoSchedulePanel drafts={drafts} onApplied={query.reload} /> : null}
              {events.length > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    Showing {filtered.length} of {events.length} event{events.length === 1 ? "" : "s"}
                  </p>
                  {hasFilters ? (
                    <button type="button" onClick={clearFilters} className="cursor-pointer text-xs font-semibold text-accent-strong hover:underline">
                      Clear filters
                    </button>
                  ) : null}
                </div>
              ) : null}
              {filtered.length === 0 ? (
                <EmptyState
                  title={events.length === 0 ? (isOrganizer ? "You have no events yet" : isManager ? "No events match" : "No events are open for booking") : "No events match your filters"}
                  description={
                    events.length === 0
                      ? isOrganizer
                        ? "Create your first event to start scheduling."
                        : isManager
                          ? "Requests for your venues will show up here."
                          : "Check back soon, scheduled events will appear here."
                      : "Try a different search term, status, or clear the filters to see everything."
                  }
                  action={
                    events.length === 0 && isOrganizer ? (
                      <LinkButton href="/events/new">Create an event</LinkButton>
                    ) : hasFilters ? (
                      <Button variant="secondary" size="sm" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    ) : undefined
                  }
                  icon="calendar-days"
                />
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((event) => (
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
