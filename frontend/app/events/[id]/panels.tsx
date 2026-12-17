"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SelectField, TextAreaField, TextField } from "@/components/fields";
import { ConfirmDialog } from "@/components/Modal";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { VenueTimeline } from "@/components/VenueTimeline";
import { useAuth } from "@/lib/auth";
import { formatMoney, localInputToIso } from "@/lib/format";
import { can } from "@/lib/permissions";
import type { Availability, BusyBlock, EventItem, StaffBooking, Venue } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

/** Organizer: choose a venue and start time, or let the scheduler choose. */
export function SchedulePanel({ event, onDone }: { event: EventItem; onDone: () => void }) {
  const { request } = useAuth();
  const [venueId, setVenueId] = useState("");
  const [start, setStart] = useState("");
  const venues = useQuery<{ venues: Venue[] }>(`/venues?minCapacity=${event.expectedAttendees}`);
  const schedule = useQuery<{ availability: Availability[]; busy: BusyBlock[] }>(venueId ? `/venues/${venueId}/schedule` : null);
  const manual = useAction();
  const auto = useAction();

  let proposed: { startsAt: string; endsAt: string } | null = null;
  if (start) {
    const startMs = new Date(start).getTime();
    if (!Number.isNaN(startMs)) {
      proposed = { startsAt: new Date(startMs).toISOString(), endsAt: new Date(startMs + event.durationMinutes * 60_000).toISOString() };
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void manual
      .run(
        () => request(`/events/${event.id}/schedule`, { method: "POST", body: { venueId, startsAt: localInputToIso(start) } }),
        "Could not request this slot",
        "Slot requested. The venue manager will review it.",
      )
      .then((ok) => ok && onDone());
  }

  return (
    <Card>
      <SectionTitle>Schedule this event</SectionTitle>
      <p className="mb-4 text-sm leading-6 text-muted">
        Pick a venue and start time yourself, or let the scheduler find a slot. The venue manager approves the request afterwards.
      </p>
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-line bg-canvas/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-body">Let the system search all venues for a conflict-free slot.</p>
        <Button
          variant="secondary"
          pending={auto.pending}
          onClick={() =>
            void auto
              .run(
                () => request("/events/auto-schedule", { method: "POST", body: { eventIds: [event.id], dryRun: false } }),
                "No venue and time works for this event",
                "Slot found and sent to the venue manager for approval.",
              )
              .then((ok) => ok && onDone())
          }
        >
          Find a slot for me
        </Button>
      </div>
      {auto.error ? <div className="mb-4"><ErrorState message={auto.error} /></div> : null}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Query query={venues}>
          {({ venues: list }) =>
            list.length === 0 ? (
              <EmptyState title="No venue is large enough" description={`No active venue holds ${event.expectedAttendees} people. Lower the expected attendance or ask a venue manager to add a larger venue.`} icon="building" />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Venue" name="venue" required value={venueId} onChange={(e) => setVenueId(e.target.value)}>
                  <option value="">Choose a venue</option>
                  {list.map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name} ({venue.city}, {venue.capacity} seats)
                    </option>
                  ))}
                </SelectField>
                <TextField label="Start time" name="start" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} hint={`The event runs ${event.durationMinutes} minutes.`} />
              </div>
            )
          }
        </Query>
        {venueId ? <Query query={schedule}>{(data) => <VenueTimeline availability={data.availability} busy={data.busy} proposed={proposed} />}</Query> : null}
        {manual.error ? <ErrorState message={manual.error} /> : null}
        <div>
          <Button type="submit" pending={manual.pending} disabled={!venueId || !start}>
            Request this slot
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Venue manager: approve or reject a pending request. */
export function ApprovalPanel({ event, onDone }: { event: EventItem; onDone: () => void }) {
  const { request } = useAuth();
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const approve = useAction();
  const reject = useAction();

  return (
    <Card className="border-caution/40">
      <SectionTitle>Approval needed</SectionTitle>
      <p className="mb-4 text-sm leading-6 text-muted">Approving confirms the slot and opens the event for booking. Rejecting frees the time at your venue.</p>
      {approve.error ? <ErrorState message={approve.error} /> : null}
      {rejecting ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void reject
              .run(() => request(`/events/${event.id}/reject`, { method: "POST", body: { reason } }), "Could not reject request", "Request rejected and the slot released.")
              .then((ok) => {
                if (ok) {
                  setRejecting(false);
                  onDone();
                }
              });
          }}
        >
          <TextAreaField label="Reason for rejecting" name="reason" required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          {reject.error ? <ErrorState message={reject.error} /> : null}
          <div className="flex gap-2">
            <Button type="submit" variant="danger" pending={reject.pending}>
              Reject request
            </Button>
            <Button variant="secondary" onClick={() => setRejecting(false)}>
              Back
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex gap-2">
          <Button
            pending={approve.pending}
            onClick={() =>
              void approve
                .run(() => request(`/events/${event.id}/approve`, { method: "POST" }), "Could not approve request", "Event approved and opened for booking.")
                .then((ok) => ok && onDone())
            }
          >
            Approve
          </Button>
          <Button variant="danger" onClick={() => setRejecting(true)}>
            Reject
          </Button>
        </div>
      )}
    </Card>
  );
}

/** Organizer or venue manager: confirm whether a past event actually happened. */
export function FinalizePanel({ event, onDone }: { event: EventItem; onDone: () => void }) {
  const { request } = useAuth();
  const [notes, setNotes] = useState("");
  const [confirmNotHeld, setConfirmNotHeld] = useState(false);
  const finalize = useAction();

  function submit(outcome: "COMPLETED" | "NOT_HELD") {
    void finalize
      .run(
        () => request(`/events/${event.id}/complete`, { method: "POST", body: { outcome, notes: notes.trim() || undefined } }),
        "Could not save the outcome",
        outcome === "COMPLETED" ? "Event marked as completed." : "Event marked as not held. Paid bookings were refunded.",
      )
      .then((ok) => {
        if (ok) {
          setConfirmNotHeld(false);
          onDone();
        }
      });
  }

  return (
    <>
      <Card className="border-caution/40">
        <SectionTitle>Did this event happen?</SectionTitle>
        <p className="mb-4 text-sm leading-6 text-muted">
          The scheduled time has passed. Confirm the outcome so tickets close and reports stay accurate.
        </p>
        <TextAreaField
          label="Notes (optional)"
          name="notes"
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          hint="For example: cancelled by the organizer, rescheduled, or any attendance notes."
        />
        {finalize.error ? <div className="my-3"><ErrorState message={finalize.error} /></div> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button pending={finalize.pending} onClick={() => submit("COMPLETED")}>
            Mark as completed
          </Button>
          <Button variant="danger" pending={finalize.pending} onClick={() => setConfirmNotHeld(true)}>
            Did not happen
          </Button>
        </div>
      </Card>
      <ConfirmDialog
        open={confirmNotHeld}
        onClose={() => {
          if (!finalize.pending) setConfirmNotHeld(false);
        }}
        title="Mark this event as not held?"
        message="Paid bookings will be refunded and tickets cancelled. This cannot be undone."
        confirmLabel="Mark as not held"
        variant="danger"
        pending={finalize.pending}
        onConfirm={() => submit("NOT_HELD")}
      />
    </>
  );
}

/** Organizer or venue manager: view and process requests. Only the organizer, who is the payee, can refund. */
export function BookingsPanel({ event, onChange }: { event: EventItem; onChange: () => void }) {
  const { request, user } = useAuth();
  const query = useQuery<{ bookings: StaffBooking[] }>(`/events/${event.id}/bookings`);
  const [summary, setSummary] = useState("");
  const [refunding, setRefunding] = useState<StaffBooking | null>(null);
  const process = useAction();
  const refund = useAction();

  async function processRequests() {
    const result = await request<{ confirmedIds: string[]; waitlistedIds: string[]; seatsRemaining: number }>(`/events/${event.id}/bookings/process`, { method: "POST" });
    setSummary(`Confirmed ${result.confirmedIds.length}, waitlisted ${result.waitlistedIds.length}. ${result.seatsRemaining} seats remain.`);
    query.reload();
    onChange();
  }

  function confirmRefund() {
    if (!refunding) return;
    void refund
      .run(() => request(`/bookings/${refunding.id}/refund`, { method: "POST" }), "Could not refund this booking", "Booking refunded and tickets cancelled.")
      .then((ok) => {
        if (ok) {
          setRefunding(null);
          query.reload();
          onChange();
        }
      });
  }

  return (
    <>
      <Card>
        <SectionTitle
          action={
            <Button
              size="sm"
              pending={process.pending}
              onClick={() => void process.run(processRequests, "Could not process bookings", "Booking requests processed.")}
            >
              Process booking requests
            </Button>
          }
        >
          Bookings
        </SectionTitle>
        <p className="mb-3 text-sm leading-6 text-muted">Requests are served in priority order: VIP first, then earliest request. Requests that do not fit join the waitlist.</p>
        {summary ? <p className="mb-3 rounded-xl border border-ok/25 bg-ok-soft px-3.5 py-2.5 text-sm text-ok">{summary}</p> : null}
        {process.error ? <ErrorState message={process.error} /> : null}
        {refund.error ? <ErrorState message={refund.error} /> : null}
        <Query query={query}>
          {({ bookings }) =>
            bookings.length === 0 ? (
              <p className="text-sm text-muted">No one has requested seats yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <thead className="text-xs tracking-wide text-muted uppercase">
                    <tr className="border-b border-line">
                      <th className="py-2.5 pr-3 font-medium">Attendee</th>
                      <th className="py-2.5 pr-3 font-medium">Seats</th>
                      <th className="py-2.5 pr-3 font-medium">Tier</th>
                      <th className="py-2.5 pr-3 font-medium">Status</th>
                      <th className="py-2.5 pr-3 font-medium">Payment</th>
                      <th className="py-2.5 text-right font-medium"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {bookings.map((booking) => (
                      <tr key={booking.id} className="transition-colors hover:bg-canvas/50">
                        <td className="py-3 pr-3">
                          <span className="font-medium text-ink">{booking.attendee.name}</span>
                          <span className="block text-xs text-muted">{booking.attendee.email}</span>
                        </td>
                        <td className="py-3 pr-3">{booking.seats}</td>
                        <td className="py-3 pr-3"><StatusBadge status={booking.tier} /></td>
                        <td className="py-3 pr-3"><StatusBadge status={booking.status} /></td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {booking.payment ? <StatusBadge status={booking.payment.status} /> : null}
                            <span className="text-xs text-muted">{formatMoney(booking.totalAmount)}</span>
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          {booking.payment?.status === "PAID" && booking.status !== "CANCELLED" && can(user, "booking:refund") ? (
                            <Button size="sm" variant="danger" disabled={refund.pending} onClick={() => setRefunding(booking)}>
                              Refund
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </Query>
      </Card>

      <ConfirmDialog
        open={refunding !== null}
        onClose={() => {
          if (!refund.pending) setRefunding(null);
        }}
        title="Refund this booking?"
        message={refunding ? `Refund ${formatMoney(refunding.totalAmount)} to ${refunding.attendee.name} and cancel their tickets? This cannot be undone.` : ""}
        confirmLabel="Refund booking"
        variant="danger"
        pending={refund.pending}
        onConfirm={confirmRefund}
      />
    </>
  );
}

/** Attendee: request seats. */
export function BookPanel({ event }: { event: EventItem }) {
  const { request } = useAuth();
  const router = useRouter();
  const [seats, setSeats] = useState("1");
  const [tier, setTier] = useState("REGULAR");
  const book = useAction();
  const unit = Number(tier === "VIP" && event.vipTicketPrice ? event.vipTicketPrice : event.ticketPrice);
  const total = unit * (Number(seats) || 0);

  return (
    <Card>
      <SectionTitle>Book seats</SectionTitle>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void book
            .run(
              () => request("/bookings", { method: "POST", body: { eventId: event.id, seats: Number(seats), tier } }),
              "Could not request seats",
              "Seats requested. Track the status in My bookings.",
            )
            .then((ok) => ok && router.push("/bookings"));
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Seats" name="seats" type="number" min={1} max={10} required value={seats} onChange={(e) => setSeats(e.target.value)} hint="Up to 10 per booking." />
          <SelectField label="Ticket type" name="tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="REGULAR">Regular ({formatMoney(event.ticketPrice)})</option>
            {event.vipTicketPrice ? <option value="VIP">VIP ({formatMoney(event.vipTicketPrice)})</option> : null}
          </SelectField>
        </div>
        <p className="rounded-xl border border-line bg-canvas/50 px-3.5 py-2.5 text-sm text-muted">
          Total: <strong className="font-semibold text-ink">{formatMoney(total)}</strong>. Your request joins the queue and is confirmed in priority order. You pay after it is confirmed.
        </p>
        {book.error ? <ErrorState message={book.error} /> : null}
        <div>
          <Button type="submit" pending={book.pending}>
            Request seats
          </Button>
        </div>
      </form>
    </Card>
  );
}
