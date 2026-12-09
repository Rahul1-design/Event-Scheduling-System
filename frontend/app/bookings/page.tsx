"use client";

import Link from "next/link";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { formatMoney, formatRange } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

const hints: Record<string, string> = {
  PENDING: "Waiting in the queue. The organizer confirms requests in priority order.",
  WAITLISTED: "The event is full right now. You will be confirmed automatically if seats free up.",
  CANCELLED: "This booking was cancelled.",
};

function BookingsContent() {
  const { request } = useAuth();
  const query = useQuery<{ bookings: Booking[] }>("/bookings");
  const action = useAction();

  const act = (path: string, body?: unknown) => void action.run(() => request(path, { method: "POST", body })).then((ok) => ok && query.reload());

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My bookings" description="Track your seat requests, pay once confirmed, and cancel if plans change." />
      {action.error ? <ErrorState message={action.error} /> : null}
      <Query query={query}>
        {({ bookings }) =>
          bookings.length === 0 ? (
            <EmptyState title="You have not booked anything yet" description="Find an event and request your seats." action={<LinkButton href="/events">Browse events</LinkButton>} />
          ) : (
            <ul className="flex flex-col gap-4">
              {bookings.map((b) => {
                const payable = b.status === "CONFIRMED" && (b.payment?.status === "PENDING" || b.payment?.status === "FAILED");
                const cancellable = b.status !== "CANCELLED" && b.tickets.every((t) => t.status !== "USED");
                return (
                  <li key={b.id} className="rounded-xl border border-line bg-surface p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link href={`/events/${b.event.id}`} className="font-semibold text-accent-strong hover:underline">{b.event.title}</Link>
                        <p className="text-sm text-muted">{formatRange(b.event.startsAt, b.event.endsAt)}</p>
                        <p className="text-sm text-muted">{b.event.venue ? `${b.event.venue.name}, ${b.event.venue.city}` : ""}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={b.status} />
                        {b.payment ? <StatusBadge status={b.payment.status} /> : null}
                        <StatusBadge status={b.tier} />
                      </div>
                    </div>
                    <p className="mt-3 text-sm">
                      {b.seats} seat{b.seats === 1 ? "" : "s"} - {formatMoney(b.totalAmount)}
                    </p>
                    {hints[b.status] ? <p className="mt-1 text-sm text-muted">{hints[b.status]}</p> : null}
                    {b.payment?.status === "FAILED" ? <p className="mt-1 text-sm text-danger">The last payment attempt failed. You can try again.</p> : null}
                    {b.payment?.status === "PAID" ? <p className="mt-1 text-sm text-muted">Paid (ref {b.payment.reference}). Your tickets are in <Link href="/tickets" className="text-accent-strong underline">My tickets</Link>.</p> : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {payable ? (
                        <>
                          <Button size="sm" disabled={action.pending} onClick={() => act(`/bookings/${b.id}/pay`, { outcome: "SUCCESS" })}>Pay now</Button>
                          <Button size="sm" variant="secondary" disabled={action.pending} onClick={() => act(`/bookings/${b.id}/pay`, { outcome: "FAILURE" })}>Simulate failed payment</Button>
                        </>
                      ) : null}
                      {cancellable ? (
                        <Button size="sm" variant="danger" disabled={action.pending} onClick={() => { if (window.confirm(b.payment?.status === "PAID" ? "Cancel and refund this booking?" : "Cancel this booking?")) act(`/bookings/${b.id}/cancel`); }}>
                          Cancel booking
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Query>
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Protected roles={["ATTENDEE"]}>
      <BookingsContent />
    </Protected>
  );
}
