"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, SectionTitle } from "@/components/Card";
import { DonutChart, type ChartDatum } from "@/components/charts";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { EventCard } from "@/components/EventCard";
import { SelectField, TextField } from "@/components/fields";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { LoadingState } from "@/components/LoadingState";
import { Stat } from "@/components/Stat";
import { StatusBadge } from "@/components/StatusBadge";
import type { DashboardData } from "@/lib/dashboard";
import { formatDateTime, formatRange } from "@/lib/format";
import type { Booking, EventItem } from "@/lib/types";
import { useQuery } from "@/lib/useQuery";

type AttendeeData = Extract<DashboardData, { role: "ATTENDEE" }>;
type SortKey = "soonest" | "price-asc" | "price-desc" | "seats";

const EMPTY_EVENTS: EventItem[] = [];
const EMPTY_BOOKINGS: Booking[] = [];

const statusOrder: Array<{ key: string; label: string; tone: ChartDatum["tone"] }> = [
  { key: "CONFIRMED", label: "Confirmed", tone: "ok" },
  { key: "PENDING", label: "Pending", tone: "caution" },
  { key: "WAITLISTED", label: "Waitlisted", tone: "accent" },
  { key: "CANCELLED", label: "Cancelled", tone: "danger" },
];

export function AttendeeDashboard({ data }: { data: AttendeeData }) {
  const eventsQuery = useQuery<{ events: EventItem[] }>("/events");
  const bookingsQuery = useQuery<{ bookings: Booking[] }>("/bookings");
  const events = eventsQuery.data?.events ?? EMPTY_EVENTS;
  const bookings = bookingsQuery.data?.bookings ?? EMPTY_BOOKINGS;

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("soonest");
  const [availableOnly, setAvailableOnly] = useState(false);

  const next = data.nextBooking;

  const statusData: ChartDatum[] = statusOrder
    .map((entry) => ({
      label: entry.label,
      tone: entry.tone,
      value: bookings.filter((booking) => booking.status === entry.key).length,
    }))
    .filter((entry) => entry.value > 0);

  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const upcomingBookings = bookings
    .filter((booking) => booking.status !== "CANCELLED" && booking.event.startsAt && new Date(booking.event.startsAt).getTime() > now)
    .sort((a, b) => new Date(a.event.startsAt ?? 0).getTime() - new Date(b.event.startsAt ?? 0).getTime());

  const query = search.trim().toLowerCase();
  const filteredEvents = events
    .filter((event) => {
      if (availableOnly && event.seatsAvailable !== null && event.seatsAvailable <= 0) return false;
      if (!query) return true;
      const haystack = [event.title, event.venue?.name, event.venue?.city, event.organizer.name].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => {
      if (sort === "price-asc") return Number(a.ticketPrice) - Number(b.ticketPrice);
      if (sort === "price-desc") return Number(b.ticketPrice) - Number(a.ticketPrice);
      if (sort === "seats") return (b.seatsAvailable ?? 0) - (a.seatsAvailable ?? 0);
      return new Date(a.startsAt ?? 0).getTime() - new Date(b.startsAt ?? 0).getTime();
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Upcoming bookings" value={data.stats.upcomingBookings} icon="ticket" tone="brand" />
        <Stat label="Valid tickets" value={data.stats.validTickets} icon="check-circle" tone="ok" />
        <Stat
          label="Payments due"
          value={data.stats.paymentsDue}
          icon="credit-card"
          tone={data.stats.paymentsDue > 0 ? "danger" : "neutral"}
          hint={data.stats.paymentsDue > 0 ? "Pay to receive your tickets" : "Nothing outstanding"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.12fr_0.88fr]">
        {next ? (
          <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-nav p-6 text-nav-text shadow-lg sm:p-7">
            <div aria-hidden className="app-grid-bg absolute inset-0 opacity-15" />
            <div aria-hidden className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-accent/25 blur-3xl" />
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-frost uppercase">
                  <Icon name="sparkles" className="h-3.5 w-3.5" />
                  Your next event
                </p>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-nav-text">
                  {next.status.replaceAll("_", " ").toLowerCase()}
                </span>
              </div>
              <h2 className="mt-3 font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
                {next.event.title}
              </h2>
              <div className="mt-4 flex flex-col gap-2 text-sm text-nav-muted">
                <p className="flex items-center gap-2">
                  <Icon name="clock" className="h-4 w-4 text-frost" />
                  {formatDateTime(next.event.startsAt)}
                </p>
                <p className="flex items-center gap-2">
                  <Icon name="map-pin" className="h-4 w-4 text-frost" />
                  {next.event.venue ? `${next.event.venue.name}, ${next.event.venue.city}` : "Venue to be confirmed"}
                </p>
              </div>
            </div>
            <div className="relative mt-6 flex flex-wrap items-center gap-2">
              <LinkButton href="/bookings" size="sm" className="gap-1.5">
                Manage booking
                <Icon name="arrow-right" className="h-4 w-4" />
              </LinkButton>
              <LinkButton href={`/events/${next.event.id}`} variant="secondary" size="sm">
                View event
              </LinkButton>
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-nav-muted">
                <Icon name="ticket" className="h-3.5 w-3.5" />
                {data.stats.validTickets} valid ticket{data.stats.validTickets === 1 ? "" : "s"}
              </span>
            </div>
          </section>
        ) : (
          <Card className="flex flex-col justify-center">
            <EmptyState
              title="No upcoming bookings"
              description="Browse scheduled events and request your seats. Your next event will appear here."
              action={<LinkButton href="/events">Browse events</LinkButton>}
              icon="ticket"
            />
          </Card>
        )}

        <Card>
          <SectionTitle
            action={
              <LinkButton href="/tickets" variant="secondary" size="sm">
                My tickets
              </LinkButton>
            }
          >
            Booking status
          </SectionTitle>
          {bookingsQuery.loading && !bookingsQuery.data ? (
            <div className="flex h-44 items-center justify-center gap-2 text-sm text-muted">
              <Icon name="loader" className="h-4 w-4" />
              Loading bookings...
            </div>
          ) : bookingsQuery.error ? (
            <ErrorState message={bookingsQuery.error} onRetry={bookingsQuery.reload} />
          ) : statusData.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-muted">No bookings yet. Your booking statuses will appear here.</p>
              <LinkButton href="/events" variant="secondary" size="sm">
                Find an event
              </LinkButton>
            </div>
          ) : (
            <DonutChart title="Booking status" centerLabel="Bookings" data={statusData} />
          )}
        </Card>
      </div>

      <section className="flex flex-col gap-4">
        <SectionTitle
          action={
            <LinkButton href="/events" variant="secondary" size="sm">
              View all
            </LinkButton>
          }
        >
          Discover events
        </SectionTitle>
        <div className="card-surface grid gap-3 rounded-2xl p-3.5 sm:grid-cols-[1fr_12rem_auto] sm:items-end sm:p-4">
          <TextField
            label="Search events"
            name="event-search"
            placeholder="Title, venue or city"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <SelectField label="Sort by" name="event-sort" value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
            <option value="soonest">Soonest first</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="seats">Most seats left</option>
          </SelectField>
          <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-accent">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(event) => setAvailableOnly(event.target.checked)}
              className="h-4 w-4 accent-[var(--app-primary)]"
            />
            Seats available
          </label>
        </div>

        {eventsQuery.loading && !eventsQuery.data ? (
          <LoadingState label="Loading events..." />
        ) : eventsQuery.error ? (
          <ErrorState message={eventsQuery.error} onRetry={eventsQuery.reload} />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title={events.length === 0 ? "No events are open for booking" : "No events match your filters"}
            description={events.length === 0 ? "Check back soon — scheduled events will appear here." : "Try a different search, sort order, or include events with no seats left."}
            action={
              events.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setAvailableOnly(false);
                    setSort("soonest");
                  }}
                  className="cursor-pointer text-sm font-semibold text-accent-strong hover:underline"
                >
                  Clear filters
                </button>
              ) : undefined
            }
            icon="calendar-days"
          />
        ) : (
          <>
            <p className="text-xs text-muted">
              Showing {filteredEvents.length} of {events.length} event{events.length === 1 ? "" : "s"}
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredEvents.slice(0, 6).map((event) => (
                <li key={event.id}>
                  <EventCard event={event} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <Card>
        <SectionTitle
          action={
            <LinkButton href="/bookings" variant="secondary" size="sm">
              All bookings
            </LinkButton>
          }
        >
          Upcoming bookings
        </SectionTitle>
        {bookingsQuery.loading && !bookingsQuery.data ? (
          <div className="flex items-center gap-2 py-5 text-sm text-muted">
            <Icon name="loader" className="h-4 w-4" />
            Loading bookings...
          </div>
        ) : upcomingBookings.length === 0 ? (
          <p className="text-sm text-muted">No upcoming bookings yet. Request seats from an event and they will show up here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {upcomingBookings.slice(0, 4).map((booking) => (
              <li key={booking.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <Link href={`/events/${booking.event.id}`} className="font-semibold text-ink transition-colors hover:text-accent-strong">
                    {booking.event.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatRange(booking.event.startsAt, booking.event.endsAt)} · {booking.event.venue ? `${booking.event.venue.name}, ${booking.event.venue.city}` : "Venue TBA"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={booking.status} />
                  {booking.payment ? <StatusBadge status={booking.payment.status} /> : null}
                  <Link
                    href="/bookings"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:border-accent hover:text-accent-strong"
                    aria-label={`Manage booking for ${booking.event.title}`}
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
  );
}
