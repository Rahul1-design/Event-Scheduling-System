"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { BarChart, DonutChart, type ChartDatum } from "@/components/charts";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SelectField, TextAreaField } from "@/components/fields";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { LoadingState } from "@/components/LoadingState";
import { Modal } from "@/components/Modal";
import { Query } from "@/components/Query";
import { ScheduleCalendar, type CalendarEvent } from "@/components/ScheduleCalendar";
import { Stat } from "@/components/Stat";
import { StatusBadge } from "@/components/StatusBadge";
import { VenueTimeline } from "@/components/VenueTimeline";
import { useAuth } from "@/lib/auth";
import type { DashboardData } from "@/lib/dashboard";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { EventItem, Venue, VenueScheduleData } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useEventBookings } from "@/lib/useEventBookings";
import { useQuery } from "@/lib/useQuery";

type ManagerData = Extract<DashboardData, { role: "VENUE_MANAGER" }>;
type PendingRequest = ManagerData["pendingRequests"][number];

const EMPTY_EVENTS: EventItem[] = [];
const EMPTY_VENUES: Venue[] = [];

function money(value: number) {
  return `Rs ${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function RequestsCard({ requests, onChanged }: { requests: PendingRequest[]; onChanged: () => void }) {
  const { request } = useAuth();
  const approve = useAction();
  const reject = useAction();
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<PendingRequest | null>(null);
  const [reason, setReason] = useState("");

  function approveNow(id: string) {
    setApprovingId(id);
    void approve
      .run(() => request(`/events/${id}/approve`, { method: "POST" }), "Could not approve request", "Event approved and opened for booking.")
      .then((ok) => {
        if (ok) onChanged();
      })
      .finally(() => setApprovingId(null));
  }

  function openReject(item: PendingRequest) {
    setReason("");
    setRejecting(item);
  }

  function rejectNow() {
    if (!rejecting) return;
    void reject
      .run(
        () => request(`/events/${rejecting.id}/reject`, { method: "POST", body: { reason } }),
        "Could not reject request",
        "Request rejected and the slot was released.",
      )
      .then((ok) => {
        if (ok) {
          setRejecting(null);
          setReason("");
          onChanged();
        }
      });
  }

  return (
    <>
      <Card className={requests.length > 0 ? "border-caution/35" : ""}>
        <SectionTitle
          action={
            <LinkButton href="/events" variant="secondary" size="sm">
              All events
            </LinkButton>
          }
        >
          Approval requests
        </SectionTitle>
        {requests.length === 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-ok/25 bg-ok-soft px-4 py-3.5 text-sm text-ok">
            <Icon name="check-circle" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>No requests are waiting. New requests from organizers will appear here.</span>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {requests.map((item) => (
              <li key={item.id} className="rounded-xl border border-line bg-canvas/40 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/events/${item.id}`} className="font-semibold text-ink transition-colors hover:text-accent-strong">
                      {item.title}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon name="user" className="h-3.5 w-3.5" />
                        {item.organizer.name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {formatDateTime(item.startsAt)}
                      </span>
                      {item.venue ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="building" className="h-3.5 w-3.5" />
                          {item.venue.name}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button size="sm" pending={approve.pending && approvingId === item.id} disabled={approve.pending || reject.pending} onClick={() => approveNow(item.id)}>
                      Approve
                    </Button>
                    <Button size="sm" variant="danger" disabled={approve.pending || reject.pending} onClick={() => openReject(item)}>
                      Reject
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={rejecting !== null}
        onClose={() => {
          if (!reject.pending) setRejecting(null);
        }}
        title="Reject this request?"
        description={rejecting ? `${rejecting.title} · ${rejecting.organizer.name}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" disabled={reject.pending} onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button variant="danger" pending={reject.pending} disabled={reason.trim().length < 3} onClick={rejectNow}>
              Reject request
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm leading-6 text-muted">
            The organizer will see your reason and can edit the event to try another slot. The venue time is released immediately.
          </p>
          <TextAreaField
            label="Reason for rejecting"
            name="reason"
            required
            minLength={3}
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            hint="Give a short, clear reason so the organizer can adjust."
          />
          {reject.error ? <ErrorState message={reject.error} /> : null}
        </div>
      </Modal>
    </>
  );
}

export function ManagerDashboard({ data, onChanged }: { data: ManagerData; onChanged: () => void }) {
  const eventsQuery = useQuery<{ events: EventItem[] }>("/events");
  const venuesQuery = useQuery<{ venues: Venue[] }>("/venues?mine=true");
  const events = eventsQuery.data?.events ?? EMPTY_EVENTS;
  const venues = venuesQuery.data?.venues ?? EMPTY_VENUES;
  const { bookings, loading: bookingsLoading } = useEventBookings(events);
  const [selectedVenueId, setSelectedVenueId] = useState("");
  const activeVenueId = selectedVenueId || venues[0]?.id || "";
  const scheduleQuery = useQuery<VenueScheduleData>(
    activeVenueId ? `/venues/${activeVenueId}/schedule` : null,
  );

  const bookingList = bookings ?? [];
  const paidBookings = bookingList.filter((booking) => booking.payment?.status === "PAID" && booking.status !== "CANCELLED");
  const revenue = paidBookings.reduce((sum, booking) => sum + Number(booking.totalAmount), 0);

  const statusCounts: Array<{ key: string; label: string; value: number; tone: ChartDatum["tone"] }> = [
    { key: "CONFIRMED", label: "Confirmed", value: 0, tone: "ok" },
    { key: "PENDING", label: "Pending", value: 0, tone: "caution" },
    { key: "WAITLISTED", label: "Waitlisted", value: 0, tone: "accent" },
    { key: "CANCELLED", label: "Cancelled", value: 0, tone: "danger" },
  ];
  for (const booking of bookingList) {
    const row = statusCounts.find((entry) => entry.key === booking.status);
    if (row) row.value += 1;
  }
  const bookingStatusData: ChartDatum[] = statusCounts
    .filter((entry) => entry.value > 0)
    .map(({ label, value, tone }) => ({ label, value, tone }));

  const revenueByEvent = new Map<string, number>();
  for (const booking of paidBookings) {
    revenueByEvent.set(booking.eventTitle, (revenueByEvent.get(booking.eventTitle) ?? 0) + Number(booking.totalAmount));
  }
  const revenueData: ChartDatum[] = [...revenueByEvent.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value], index) => ({
      label,
      value,
      tone: (["brand", "ok", "accent", "gold", "caution", "brand"] as const)[index % 6],
    }));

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

  const recentBookings = [...bookingList].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  function reloadAll() {
    onChanged();
    eventsQuery.reload();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Your venues" value={data.stats.venues} icon="building" tone="brand" hint="Active and inactive spaces" />
        <Stat label="Waiting for approval" value={data.stats.pendingApprovals} icon="clock" tone="gold" hint={data.stats.pendingApprovals > 0 ? "Action needed" : "All caught up"} />
        <Stat label="Upcoming events" value={data.stats.upcomingEvents} icon="calendar-days" tone="ok" />
        <Stat label="Tickets checked in" value={data.stats.ticketsCheckedIn} icon="shield" tone="brand" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <SectionTitle action={<span className="rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">{money(revenue)}</span>}>
            Revenue by event
          </SectionTitle>
          {bookingsLoading ? (
            <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted">
              <Icon name="loader" className="h-4 w-4" />
              Loading booking analytics...
            </div>
          ) : revenueData.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No paid bookings yet. Revenue will appear here as payments come in.</p>
          ) : (
            <BarChart data={revenueData} formatValue={(value) => money(value)} />
          )}
        </Card>

        <Card>
          <SectionTitle>Booking status</SectionTitle>
          {bookingsLoading ? (
            <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted">
              <Icon name="loader" className="h-4 w-4" />
              Loading bookings...
            </div>
          ) : bookingStatusData.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No booking requests yet.</p>
          ) : (
            <DonutChart title="Booking status" centerLabel="Bookings" data={bookingStatusData} />
          )}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <RequestsCard requests={data.pendingRequests} onChanged={reloadAll} />

        <Card>
          <SectionTitle
            action={
              activeVenueId ? (
                <LinkButton href={`/venues/${activeVenueId}`} variant="secondary" size="sm">
                  Manage venue
                </LinkButton>
              ) : undefined
            }
          >
            Venue availability
          </SectionTitle>
          {venuesQuery.loading && !venuesQuery.data ? (
            <LoadingState label="Loading venues..." />
          ) : venuesQuery.data && venues.length === 0 ? (
            <EmptyState
              title="No venues yet"
              description="Add a venue and publish the time windows when organizers can book it."
              action={<LinkButton href="/venues/new" size="sm">Add venue</LinkButton>}
              icon="building"
            />
          ) : venuesQuery.error ? (
            <ErrorState message={venuesQuery.error} onRetry={venuesQuery.reload} />
          ) : (
            <div className="flex flex-col gap-4">
              <SelectField label="Venue" name="venue" value={activeVenueId} onChange={(event) => setSelectedVenueId(event.target.value)}>
                {venues.map((venue) => (
                  <option key={venue.id} value={venue.id}>
                    {venue.name} ({venue.city})
                  </option>
                ))}
              </SelectField>
              <Query query={scheduleQuery}>
                {(schedule) => (
                  <VenueTimeline
                    availability={schedule.availability}
                    specialHours={schedule.specialHours}
                    closures={schedule.closures}
                    busy={schedule.busy}
                    maxDays={6}
                  />
                )}
              </Query>
            </div>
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
          Event calendar
        </SectionTitle>
        {eventsQuery.loading && !eventsQuery.data ? (
          <LoadingState label="Loading event calendar..." />
        ) : eventsQuery.data ? (
          <ScheduleCalendar events={calendarEvents} />
        ) : (
          <ErrorState message={eventsQuery.error ?? "Could not load events"} onRetry={eventsQuery.reload} />
        )}
      </Card>

      <Card>
        <SectionTitle
          action={
            <LinkButton href="/events" variant="secondary" size="sm">
              View events
            </LinkButton>
          }
        >
          Recent bookings
        </SectionTitle>
        {bookingsLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted">
            <Icon name="loader" className="h-4 w-4" />
            Loading bookings...
          </div>
        ) : recentBookings.length === 0 ? (
          <p className="text-sm text-muted">No bookings have been made at your venues yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recentBookings.map((booking) => (
              <li key={booking.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{booking.attendee.name}</p>
                  <p className="truncate text-xs text-muted">
                    {booking.eventTitle} · {booking.seats} seat{booking.seats === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={booking.status} />
                  {booking.payment ? <StatusBadge status={booking.payment.status} /> : null}
                  <span className="w-24 text-right text-xs font-semibold text-ink">{formatMoney(booking.totalAmount)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
