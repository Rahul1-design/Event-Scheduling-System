"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { BarChart, DonutChart, type ChartDatum, type ChartTone } from "@/components/charts";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/fields";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { LoadingState } from "@/components/LoadingState";
import { Query } from "@/components/Query";
import { ScheduleCalendar, type CalendarEvent } from "@/components/ScheduleCalendar";
import { Stat } from "@/components/Stat";
import type { DashboardData } from "@/lib/dashboard";
import { formatDateTime } from "@/lib/format";
import type { EventItem, Venue } from "@/lib/types";
import { useEventBookings } from "@/lib/useEventBookings";
import { useQuery } from "@/lib/useQuery";

type OrganizerData = Extract<DashboardData, { role: "EVENT_ORGANIZER" }>;

const EMPTY_EVENTS: EventItem[] = [];

function money(value: string | number) {
  return `Rs ${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

const eventStatusMeta: Record<string, { label: string; tone: ChartTone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_APPROVAL: { label: "Awaiting approval", tone: "caution" },
  SCHEDULED: { label: "Scheduled", tone: "ok" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  COMPLETED: { label: "Completed", tone: "brand" },
  NOT_HELD: { label: "Did not happen", tone: "neutral" },
};

function VenueSearchCard() {
  const [city, setCity] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [applied, setApplied] = useState({ city: "", minCapacity: "" });

  const params = new URLSearchParams();
  if (applied.city) params.set("city", applied.city);
  if (applied.minCapacity) params.set("minCapacity", applied.minCapacity);
  const query = useQuery<{ venues: Venue[] }>(`/venues${params.size ? `?${params}` : ""}`);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplied({ city, minCapacity });
  }

  function reset() {
    setCity("");
    setMinCapacity("");
    setApplied({ city: "", minCapacity: "" });
  }

  const hasFilters = Boolean(applied.city || applied.minCapacity);

  return (
    <Card>
      <SectionTitle
        action={
          <LinkButton href="/venues" variant="secondary" size="sm">
            All venues
          </LinkButton>
        }
      >
        Find venue availability
      </SectionTitle>
      <p className="mb-4 text-sm text-muted">
        Search venues by city and minimum capacity, then open a venue to see its published windows on the timeline.
      </p>
      <form onSubmit={search} className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
        <TextField
          label="City"
          name="venue-city"
          placeholder="e.g. Kathmandu"
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
        <TextField
          label="Min seats"
          name="venue-capacity"
          type="number"
          min={1}
          placeholder="100"
          value={minCapacity}
          onChange={(event) => setMinCapacity(event.target.value)}
        />
        <div className="flex gap-2">
          <Button type="submit" size="md" className="gap-1.5">
            <Icon name="search" className="h-4 w-4" />
            Search
          </Button>
          {hasFilters ? (
            <Button type="button" variant="ghost" size="md" onClick={reset}>
              Reset
            </Button>
          ) : null}
        </div>
      </form>

      <div className="mt-4">
        <Query query={query}>
          {({ venues }) =>
            venues.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">
                No active venue fits those filters. Try a lower minimum capacity or another city.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {venues.slice(0, 5).map((venue) => (
                  <li key={venue.id}>
                    <Link
                      href={`/venues/${venue.id}`}
                      className="group flex items-center gap-3 rounded-xl border border-line bg-canvas/40 p-3 transition-all hover:border-accent hover:bg-surface"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
                        <Icon name="building" className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{venue.name}</span>
                        <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                          <span>{venue.city}</span>
                          <span aria-hidden>·</span>
                          <span>{venue.capacity.toLocaleString()} seats</span>
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent-strong">
                        Availability
                        <Icon name="arrow-right" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          }
        </Query>
        {query.data && query.data.venues.length > 5 ? (
          <p className="mt-2 text-xs text-muted">Showing the first 5 of {query.data.venues.length} venues.</p>
        ) : null}
      </div>
    </Card>
  );
}

export function OrganizerDashboard({ data }: { data: OrganizerData }) {
  const eventsQuery = useQuery<{ events: EventItem[] }>("/events");
  const events = eventsQuery.data?.events ?? EMPTY_EVENTS;
  const { bookings, loading: bookingsLoading } = useEventBookings(events);

  const statusData: ChartDatum[] = eventsQuery.data
    ? (() => {
        const counts = new Map<string, number>();
        for (const event of events) counts.set(event.status, (counts.get(event.status) ?? 0) + 1);
        return [...counts.entries()].map(([status, value]) => {
          const meta = eventStatusMeta[status] ?? { label: status.replaceAll("_", " ").toLowerCase(), tone: "neutral" as ChartTone };
          return { label: meta.label, value, tone: meta.tone };
        });
      })()
    : ([
        { label: "Draft", value: data.stats.drafts, tone: "neutral" as ChartTone },
        { label: "Awaiting approval", value: data.stats.pendingApproval, tone: "caution" as ChartTone },
        { label: "Scheduled", value: data.stats.scheduled, tone: "ok" as ChartTone },
        { label: "Rejected", value: data.stats.rejected, tone: "danger" as ChartTone },
      ] satisfies ChartDatum[]).filter((entry) => entry.value > 0);

  const bookingList = bookings ?? [];
  const confirmedSeatsByEvent = new Map<string, number>();
  for (const booking of bookingList) {
    if (booking.status === "CONFIRMED") {
      confirmedSeatsByEvent.set(booking.eventTitle, (confirmedSeatsByEvent.get(booking.eventTitle) ?? 0) + booking.seats);
    }
  }
  const baseEvents = events.slice(0, 8);
  const usingConfirmed = confirmedSeatsByEvent.size > 0;
  const seatData: ChartDatum[] = baseEvents
    .map((event, index) => ({
      label: event.title,
      value: usingConfirmed ? (confirmedSeatsByEvent.get(event.title) ?? 0) : event.expectedAttendees,
      tone: (["brand", "ok", "accent", "gold", "caution", "brand"] as const)[index % 6],
    }))
    .filter((entry) => entry.value > 0);

  const pipeline = {
    confirmed: bookingList.filter((booking) => booking.status === "CONFIRMED").length,
    pending: bookingList.filter((booking) => booking.status === "PENDING").length,
    waitlisted: bookingList.filter((booking) => booking.status === "WAITLISTED").length,
  };

  const calendarEvents: CalendarEvent[] = events.map((event) => ({
    id: event.id,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    schedules: event.schedules,
    status: event.status,
    href: `/events/${event.id}`,
    meta: event.venue?.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Drafts to schedule"
          value={data.stats.drafts + data.stats.rejected}
          hint={data.stats.rejected ? `${data.stats.rejected} rejected` : "Ready for a venue and time"}
          icon="calendar-days"
          tone="brand"
        />
        <Stat label="Awaiting approval" value={data.stats.pendingApproval} icon="clock" tone="gold" hint="With venue managers" />
        <Stat label="Scheduled events" value={data.stats.scheduled} icon="check-circle" tone="ok" />
        <Stat
          label="Revenue collected"
          value={money(data.stats.revenue)}
          hint={`${data.stats.confirmedSeats} confirmed seats`}
          icon="wallet"
          tone="ok"
        />
      </div>

      {data.stats.bookingsToProcess > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-caution/35 bg-caution-soft px-4 py-3.5">
          <p className="flex items-start gap-2.5 text-sm text-caution">
            <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong className="font-semibold">{data.stats.bookingsToProcess}</strong> booking request
              {data.stats.bookingsToProcess === 1 ? " is" : "s are"} waiting. Open an event and process its requests to confirm seats in priority order.
            </span>
          </p>
          <LinkButton href="/events" variant="secondary" size="sm">
            Review events
          </LinkButton>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <SectionTitle>Event pipeline</SectionTitle>
          {statusData.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">Create an event to see its status here.</p>
          ) : (
            <DonutChart title="Event pipeline" centerLabel="Events" data={statusData} />
          )}
        </Card>

        <Card>
          <SectionTitle>{usingConfirmed ? "Confirmed seats by event" : "Expected attendance by event"}</SectionTitle>
          {bookingsLoading && !bookings ? (
            <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted">
              <Icon name="loader" className="h-4 w-4" />
              Loading event statistics...
            </div>
          ) : seatData.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No events with seat demand yet.</p>
          ) : (
            <BarChart data={seatData} />
          )}
          {bookings ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/25 bg-ok-soft px-2.5 py-1 font-semibold text-ok">
                <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
                Confirmed {pipeline.confirmed}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-caution/25 bg-caution-soft px-2.5 py-1 font-semibold text-caution">
                <span className="h-1.5 w-1.5 rounded-full bg-caution" aria-hidden />
                Pending {pipeline.pending}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 font-semibold text-accent-strong">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                Waitlisted {pipeline.waitlisted}
              </span>
            </div>
          ) : null}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <VenueSearchCard />

        <Card>
          <SectionTitle
            action={
              <LinkButton href="/events/new" size="sm" className="gap-1.5">
                <Icon name="plus" className="h-4 w-4" />
                New event
              </LinkButton>
            }
          >
            Upcoming events
          </SectionTitle>
          {data.upcoming.length === 0 ? (
            <EmptyState
              title="Nothing scheduled yet"
              description="Create an event and let the system find a venue and time that fits."
              action={<LinkButton href="/events/new" size="sm">Create an event</LinkButton>}
              icon="calendar-days"
            />
          ) : (
            <ul className="divide-y divide-line">
              {data.upcoming.map((event) => (
                <li key={event.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/events/${event.id}`} className="font-semibold text-ink transition-colors hover:text-accent-strong">
                        {event.title}
                      </Link>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {formatDateTime(event.startsAt)}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        <Icon name="map-pin" className="h-3.5 w-3.5" />
                        {event.venue?.name ?? "Venue not assigned"}
                      </p>
                    </div>
                    <Link
                      href={`/events/${event.id}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:border-accent hover:text-accent-strong"
                      aria-label={`Open ${event.title}`}
                    >
                      <Icon name="arrow-right" className="h-4 w-4" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <SectionTitle
          action={
            <LinkButton href="/events" variant="secondary" size="sm">
              All events
            </LinkButton>
          }
        >
          Scheduling calendar
        </SectionTitle>
        {eventsQuery.loading && !eventsQuery.data ? (
          <LoadingState label="Loading scheduling calendar..." />
        ) : eventsQuery.data ? (
          events.length === 0 ? (
            <EmptyState
              title="No events to place on the calendar"
              description="Once you create events and schedule them, they will appear here with clear status colors."
              action={<LinkButton href="/events/new" size="sm">New event</LinkButton>}
              icon="calendar-days"
            />
          ) : (
            <ScheduleCalendar events={calendarEvents} />
          )
        ) : (
          <ErrorState message={eventsQuery.error ?? "Could not load events"} onRetry={eventsQuery.reload} />
        )}
      </Card>
    </div>
  );
}
