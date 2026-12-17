"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { ConfirmDialog } from "@/components/Modal";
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
  const [cancelling, setCancelling] = useState<Booking | null>(null);

  const act = (path: string, body: unknown, fallback: string, successMessage: string) =>
    void action
      .run(() => request(path, { method: "POST", body }), fallback, successMessage)
      .then((ok) => ok && query.reload());

  function confirmCancel() {
    if (!cancelling) return;
    const paid = cancelling.payment?.status === "PAID";
    void action
      .run(
        () => request(`/bookings/${cancelling.id}/cancel`, { method: "POST" }),
        "Could not cancel this booking",
        paid ? "Booking cancelled and payment refunded." : "Booking cancelled.",
      )
      .then((ok) => {
        if (ok) {
          setCancelling(null);
          query.reload();
        }
      });
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <PageHeader title="My bookings" description="Track your seat requests, pay once confirmed, and cancel if plans change." />
        {action.error && !cancelling ? <ErrorState message={action.error} /> : null}
        <Query query={query}>
          {({ bookings }) =>
            bookings.length === 0 ? (
              <EmptyState
                title="You have not booked anything yet"
                description="Find an event and request your seats."
                action={<LinkButton href="/events">Browse events</LinkButton>}
                icon="ticket"
              />
            ) : (
              <ul className="flex flex-col gap-4">
                {bookings.map((booking) => {
                  const payable = booking.status === "CONFIRMED" && (booking.payment?.status === "PENDING" || booking.payment?.status === "FAILED");
                  const cancellable = booking.status !== "CANCELLED" && booking.tickets.every((ticket) => ticket.status !== "USED");
                  const paid = booking.payment?.status === "PAID";
                  return (
                    <li key={booking.id} className="card-surface rounded-2xl p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/events/${booking.event.id}`}
                            className="font-display text-lg leading-tight font-bold tracking-tight text-ink transition-colors hover:text-accent-strong"
                          >
                            {booking.event.title}
                          </Link>
                          <p className="mt-1.5 flex items-center gap-2 text-sm text-muted">
                            <Icon name="calendar-days" className="h-4 w-4 shrink-0 text-accent-strong/80" />
                            {formatRange(booking.event.startsAt, booking.event.endsAt)}
                          </p>
                          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                            <Icon name="map-pin" className="h-4 w-4 shrink-0 text-accent-strong/80" />
                            {booking.event.venue ? `${booking.event.venue.name}, ${booking.event.venue.city}` : "Venue to be confirmed"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge status={booking.status} />
                          {booking.payment ? <StatusBadge status={booking.payment.status} /> : null}
                          <StatusBadge status={booking.tier} />
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-4 text-sm">
                        <span className="font-semibold text-ink">
                          {booking.seats} seat{booking.seats === 1 ? "" : "s"}
                        </span>
                        <span className="text-muted">{formatMoney(booking.totalAmount)}</span>
                      </div>
                      {hints[booking.status] ? <p className="mt-2 text-sm text-muted">{hints[booking.status]}</p> : null}
                      {booking.payment?.status === "FAILED" ? (
                        <p className="mt-2 text-sm text-danger">The last payment attempt failed. You can try again.</p>
                      ) : null}
                      {paid ? (
                        <p className="mt-2 text-sm text-muted">
                          Paid (ref {booking.payment?.reference}). Your tickets are in{" "}
                          <Link href="/tickets" className="font-medium text-accent-strong underline underline-offset-2">
                            My tickets
                          </Link>
                          .
                        </p>
                      ) : null}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {payable ? (
                          <>
                            <Button
                              size="sm"
                              disabled={action.pending}
                              onClick={() => act(`/bookings/${booking.id}/pay`, { outcome: "SUCCESS" }, "Payment could not be completed", "Payment received. Your tickets are ready.")}
                            >
                              Pay now
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={action.pending}
                              onClick={() => act(`/bookings/${booking.id}/pay`, { outcome: "FAILURE" }, "Could not record this attempt", "Payment marked as failed. You can try again when ready.")}
                            >
                              Simulate failed payment
                            </Button>
                          </>
                        ) : null}
                        {cancellable ? (
                          <Button size="sm" variant="danger" disabled={action.pending} onClick={() => setCancelling(booking)}>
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
      <ConfirmDialog
        open={cancelling !== null}
        onClose={() => {
          if (!action.pending) setCancelling(null);
        }}
        title={cancelling?.payment?.status === "PAID" ? "Cancel and refund this booking?" : "Cancel this booking?"}
        message={
          cancelling?.payment?.status === "PAID"
            ? `Your ${formatMoney(cancelling.totalAmount)} payment will be refunded and your tickets cancelled. This cannot be undone.`
            : "Your seat request will be cancelled. This cannot be undone."
        }
        confirmLabel={cancelling?.payment?.status === "PAID" ? "Cancel and refund" : "Cancel booking"}
        cancelLabel="Keep booking"
        variant="danger"
        pending={action.pending}
        onConfirm={confirmCancel}
      />
    </>
  );
}

export default function BookingsPage() {
  return (
    <Protected roles={["ATTENDEE"]}>
      <BookingsContent />
    </Protected>
  );
}
