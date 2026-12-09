"use client";

import Link from "next/link";
import { Card, SectionTitle } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { Stat } from "@/components/Stat";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/useQuery";

type PendingRequest = { id: string; title: string; startsAt: string | null; organizer: { name: string }; venue: { name: string } | null };
type UpcomingEvent = { id: string; title: string; startsAt: string | null; venue: { name: string } | null };

type DashboardData =
  | { role: "ADMIN"; stats: { users: number; activeUsers: number; venues: number; upcomingEvents: number } }
  | { role: "VENUE_MANAGER"; stats: { venues: number; pendingApprovals: number; upcomingEvents: number; ticketsCheckedIn: number }; pendingRequests: PendingRequest[] }
  | {
      role: "EVENT_ORGANIZER";
      stats: { drafts: number; pendingApproval: number; scheduled: number; rejected: number; confirmedSeats: number; bookingsToProcess: number; revenue: string };
      upcoming: UpcomingEvent[];
    }
  | {
      role: "ATTENDEE";
      stats: { upcomingBookings: number; validTickets: number; paymentsDue: number };
      nextBooking: { id: string; status: string; event: { id: string; title: string; startsAt: string | null; venue: { name: string; city: string } | null } } | null;
    };

function EventLinks({ items }: { items: Array<{ id: string; title: string; startsAt: string | null; meta: string }> }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.id} className="py-2.5">
          <Link href={`/events/${item.id}`} className="font-medium text-accent-strong hover:underline">
            {item.title}
          </Link>
          <p className="text-sm text-muted">
            {formatDateTime(item.startsAt)} - {item.meta}
          </p>
        </li>
      ))}
    </ul>
  );
}

function DashboardView({ data }: { data: DashboardData }) {
  if (data.role === "ADMIN") {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Accounts" value={data.stats.users} />
          <Stat label="Active accounts" value={data.stats.activeUsers} />
          <Stat label="Venues" value={data.stats.venues} />
          <Stat label="Upcoming events" value={data.stats.upcomingEvents} />
        </div>
        <Card>
          <SectionTitle action={<LinkButton href="/users" variant="secondary" size="sm">Manage users</LinkButton>}>Account administration</SectionTitle>
          <p className="text-sm text-muted">
            Account changes are limited to activation and deactivation, and every action is written to the audit log. Events, venues and bookings are managed by their owners.
          </p>
        </Card>
      </div>
    );
  }

  if (data.role === "VENUE_MANAGER") {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Your venues" value={data.stats.venues} />
          <Stat label="Waiting for your approval" value={data.stats.pendingApprovals} />
          <Stat label="Upcoming events" value={data.stats.upcomingEvents} />
          <Stat label="Tickets checked in" value={data.stats.ticketsCheckedIn} />
        </div>
        <Card>
          <SectionTitle action={<LinkButton href="/events" variant="secondary" size="sm">All events</LinkButton>}>Approval requests</SectionTitle>
          {data.pendingRequests.length === 0 ? (
            <p className="text-sm text-muted">No requests are waiting. New requests from organizers will appear here.</p>
          ) : (
            <EventLinks items={data.pendingRequests.map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt, meta: `${e.organizer.name} at ${e.venue?.name ?? "venue"}` }))} />
          )}
        </Card>
      </div>
    );
  }

  if (data.role === "EVENT_ORGANIZER") {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Drafts to schedule" value={data.stats.drafts + data.stats.rejected} hint={data.stats.rejected ? `${data.stats.rejected} rejected` : undefined} />
          <Stat label="Awaiting approval" value={data.stats.pendingApproval} />
          <Stat label="Scheduled events" value={data.stats.scheduled} />
          <Stat label="Revenue collected" value={formatMoney(data.stats.revenue)} hint={`${data.stats.confirmedSeats} confirmed seats`} />
        </div>
        {data.stats.bookingsToProcess > 0 ? (
          <Card className="border-caution/40 bg-caution-soft">
            <p className="text-sm text-caution">
              {data.stats.bookingsToProcess} booking request{data.stats.bookingsToProcess === 1 ? " is" : "s are"} waiting. Open an event and process its requests to confirm seats in priority order.
            </p>
          </Card>
        ) : null}
        <Card>
          <SectionTitle action={<LinkButton href="/events/new" size="sm">New event</LinkButton>}>Upcoming events</SectionTitle>
          {data.upcoming.length === 0 ? (
            <p className="text-sm text-muted">Nothing is scheduled yet. Create an event and let the system find a venue and time.</p>
          ) : (
            <EventLinks items={data.upcoming.map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt, meta: e.venue?.name ?? "venue" }))} />
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Upcoming bookings" value={data.stats.upcomingBookings} />
        <Stat label="Valid tickets" value={data.stats.validTickets} />
        <Stat label="Payments due" value={data.stats.paymentsDue} />
      </div>
      <Card>
        <SectionTitle>Your next event</SectionTitle>
        {data.nextBooking ? (
          <EventLinks
            items={[{ id: data.nextBooking.event.id, title: data.nextBooking.event.title, startsAt: data.nextBooking.event.startsAt, meta: `${data.nextBooking.event.venue?.name ?? "venue"} (${data.nextBooking.status.toLowerCase()})` }]}
          />
        ) : (
          <EmptyState title="No upcoming bookings" description="Browse scheduled events and book your seats." action={<LinkButton href="/events">Browse events</LinkButton>} />
        )}
      </Card>
    </div>
  );
}

function DashboardContent() {
  const { user } = useAuth();
  const query = useQuery<DashboardData>("/dashboard");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={`Welcome, ${user?.name.split(" ")[0] ?? ""}`} description="Here is what needs your attention." />
      <Query query={query}>{(data) => <DashboardView data={data} />}</Query>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Protected>
      <DashboardContent />
    </Protected>
  );
}
