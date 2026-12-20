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
import { formatMoney } from "@/lib/format";
import { can } from "@/lib/permissions";
import {
  SCHEDULE_MODE_LABELS,
  buildScheduleRows,
  dateInputFromDate,
  dateInputFromIso,
  evaluateScheduleRows,
  parseTimeInput,
  rowsToSchedulePayload,
  timeInputFromIso,
  type CustomTimes,
  type VenueValidationData,
} from "@/lib/schedule";
import type { EventItem, ScheduleMode, StaffBooking, Venue, VenueScheduleData } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

function clampTime(value: string, minutes: number): string {
  const time = parseTimeInput(value) ?? { hour: 9, minute: 0 };
  const total = Math.min(23 * 60 + 59, Math.max(0, time.hour * 60 + time.minute + minutes));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

type StoredScheduleInit = {
  mode: ScheduleMode;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  customEnabled: boolean;
  customTimes: CustomTimes;
};

function storedSchedule(event: EventItem): StoredScheduleInit {
  const schedules = (event.schedules.length > 0
    ? event.schedules
    : event.startsAt && event.endsAt
      ? [{ startsAt: event.startsAt, endsAt: event.endsAt }]
      : []
  )
    .slice()
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const mode = event.scheduleMode ?? (schedules.length > 1 ? "DAILY" : "SINGLE");
  if (schedules.length === 0) {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const startDate = dateInputFromDate(date);
    return {
      mode,
      startDate,
      endDate: startDate,
      startTime: "09:00",
      endTime: clampTime("09:00", event.durationMinutes),
      customEnabled: false,
      customTimes: {},
    };
  }
  const first = schedules[0];
  const last = schedules[schedules.length - 1];
  const startDate = dateInputFromIso(first.startsAt);
  const startTime = timeInputFromIso(first.startsAt);
  const endTime = timeInputFromIso(first.endsAt);
  if (mode === "DAILY") {
    const customTimes: CustomTimes = {};
    for (const entry of schedules) {
      customTimes[dateInputFromIso(entry.startsAt)] = {
        startTime: timeInputFromIso(entry.startsAt),
        endTime: timeInputFromIso(entry.endsAt),
      };
    }
    const customEnabled = schedules.some(
      (entry) => timeInputFromIso(entry.startsAt) !== startTime || timeInputFromIso(entry.endsAt) !== endTime,
    );
    return {
      mode,
      startDate,
      endDate: dateInputFromIso(last.startsAt),
      startTime,
      endTime,
      customEnabled,
      customTimes,
    };
  }
  if (mode === "MULTI_DAY") {
    return {
      mode,
      startDate,
      endDate: dateInputFromIso(last.endsAt),
      startTime,
      endTime: timeInputFromIso(last.endsAt),
      customEnabled: false,
      customTimes: {},
    };
  }
  return { mode, startDate, endDate: startDate, startTime, endTime, customEnabled: false, customTimes: {} };
}

/** Organizer: confirm the stored schedule and choose a venue, or auto-schedule a single-day event. */
export function SchedulePanel({ event, onDone }: { event: EventItem; onDone: () => void }) {
  const { request } = useAuth();
  const initial = storedSchedule(event);
  const [venueId, setVenueId] = useState("");
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [startTime, setStartTime] = useState(initial.startTime);
  const [endTime, setEndTime] = useState(initial.endTime);
  const [customEnabled, setCustomEnabled] = useState(initial.customEnabled);
  const [customTimes, setCustomTimes] = useState<CustomTimes>(initial.customTimes);
  const [nowMs] = useState(() => Date.now());
  const venues = useQuery<{ venues: Venue[] }>(`/venues?minCapacity=${event.expectedAttendees}`);
  const scheduleQuery = useQuery<VenueScheduleData>(venueId ? `/venues/${venueId}/schedule` : null);
  const manual = useAction();
  const auto = useAction();

  const mode = initial.mode;
  const venueList = (venues.data?.venues ?? []).filter(
    (venue) => venue.isActive && venue.capacity >= event.expectedAttendees,
  );
  const selectedVenue = venueList.find((venue) => venue.id === venueId);

  const { rows, rangeError } = buildScheduleRows({
    mode,
    startDate,
    endDate,
    startTime,
    endTime,
    customTimes: customEnabled ? customTimes : undefined,
  });
  const rangeDates = mode === "DAILY"
    ? buildScheduleRows({ mode, startDate, endDate, startTime, endTime }).rows
    : [];
  const venueReady = Boolean(
    venueId &&
    selectedVenue &&
    scheduleQuery.data &&
    !scheduleQuery.loading &&
    !scheduleQuery.refreshing &&
    !venues.loading,
  );
  const venueUnavailable = Boolean(venueId && !venueReady);
  const venueForValidation: VenueValidationData | null = venueReady && scheduleQuery.data
    ? { ...scheduleQuery.data, isActive: selectedVenue?.isActive, capacity: selectedVenue?.capacity }
    : null;
  const issues = evaluateScheduleRows(rows, { nowMs, attendees: event.expectedAttendees, venue: venueForValidation });
  const hasIssues =
    Boolean(rangeError) ||
    rows.length === 0 ||
    rows.some((row) => (issues.get(row.key)?.length ?? 0) > 0);
  const canSubmit = Boolean(venueId) && !hasIssues && !venueUnavailable;
  const proposed = rows
    .filter((row) => row.startsAt && row.endsAt)
    .map((row) => ({ startsAt: row.startsAt!.toISOString(), endsAt: row.endsAt!.toISOString() }));

  function updateDayTime(date: string, field: "startTime" | "endTime", value: string) {
    setCustomTimes((current) => ({
      ...current,
      [date]: { ...(current[date] ?? { startTime, endTime }), [field]: value },
    }));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    void manual
      .run(
        () =>
          request(`/events/${event.id}/schedule`, {
            method: "POST",
            body: { venueId, schedules: rowsToSchedulePayload(rows) },
          }),
        "Could not request this schedule",
        "Schedule requested. The venue manager will review it.",
      )
      .then((ok) => ok && onDone());
  }

  return (
    <Card>
      <SectionTitle>Schedule this event</SectionTitle>
      <p className="mb-4 text-sm leading-6 text-muted">
        This event is {SCHEDULE_MODE_LABELS[mode].toLowerCase()}. Adjust its times if needed, choose a venue, then send the
        request for the venue manager to approve.
      </p>
      {mode === "SINGLE" ? (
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
      ) : (
        <p className="mb-5 rounded-xl border border-line bg-canvas/50 px-3.5 py-2.5 text-xs leading-5 text-muted">
          Automatic venue search is available only for single-day events. Choose a venue and confirm the sessions below.
        </p>
      )}
      {auto.error ? <div className="mb-4"><ErrorState message={auto.error} /></div> : null}

      <form onSubmit={submit} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-4 rounded-xl border border-line bg-canvas/40 p-4">
          <legend className="px-1 text-sm font-medium text-ink">Sessions</legend>
          {mode === "SINGLE" ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label="Date" name="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <TextField label="Start time" name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <TextField label="End time" name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          ) : null}
          {mode === "MULTI_DAY" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TextField label="Start date" name="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <TextField label="Start time" name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <TextField label="End date" name="endDate" type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              <TextField label="End time" name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          ) : null}
          {mode === "DAILY" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <TextField label="Start date" name="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <TextField label="End date" name="endDate" type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                <TextField label="Daily start time" name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                <TextField label="Daily end time" name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
              <label className="flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--app-primary)]"
                  checked={customEnabled}
                  onChange={(e) => {
                    setCustomEnabled(e.target.checked);
                    if (!e.target.checked) setCustomTimes({});
                  }}
                />
                Customize times for each day
              </label>
              {customEnabled ? (
                <div className="rounded-xl border border-line bg-surface p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted">Edit any day that differs from the daily default ({startTime} – {endTime}).</p>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setCustomTimes({})}>
                      Reset all days
                    </Button>
                  </div>
                  <ul className="max-h-60 divide-y divide-line overflow-y-auto">
                    {rangeDates.map((row) => {
                      const values = customTimes[row.date] ?? { startTime, endTime };
                      return (
                        <li key={row.key} className="grid gap-2 py-2 sm:grid-cols-[1fr_8rem_8rem] sm:items-end">
                          <span className="text-sm font-medium text-ink">{row.date}</span>
                          <TextField
                            label="Start"
                            name={`custom-start-${row.date}`}
                            type="time"
                            value={values.startTime}
                            onChange={(e) => updateDayTime(row.date, "startTime", e.target.value)}
                          />
                          <TextField
                            label="End"
                            name={`custom-end-${row.date}`}
                            type="time"
                            value={values.endTime}
                            onChange={(e) => updateDayTime(row.date, "endTime", e.target.value)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}
        </fieldset>

        <Query query={venues}>
          {({ venues: list }) => {
            const eligible = list.filter((venue) => venue.isActive && venue.capacity >= event.expectedAttendees);
            if (eligible.length === 0) {
              return (
                <EmptyState
                  title="No venue is large enough"
                  description={`No active venue holds ${event.expectedAttendees} people. Lower the expected attendance or ask a venue manager to add a larger venue.`}
                  icon="building"
                />
              );
            }
            return (
              <>
                <SelectField
                  label="Venue"
                  name="venue"
                  required
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                  hint="Every session is checked against opening hours, closures and existing bookings."
                >
                  <option value="">Choose a venue</option>
                  {eligible.map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name} ({venue.city}, {venue.capacity} seats)
                    </option>
                  ))}
                </SelectField>
                {venueId && scheduleQuery.error ? <ErrorState message={scheduleQuery.error} /> : null}
                {venueId && !scheduleQuery.error && venueUnavailable ? (
                  <p className="flex items-center gap-2 text-xs text-muted">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
                    Checking venue availability for every session...
                  </p>
                ) : null}
                {scheduleQuery.data ? (
                  <VenueTimeline
                    availability={scheduleQuery.data.availability}
                    specialHours={scheduleQuery.data.specialHours}
                    closures={scheduleQuery.data.closures}
                    busy={scheduleQuery.data.busy}
                    proposed={proposed}
                  />
                ) : null}
              </>
            );
          }}
        </Query>

        <div className="rounded-xl border border-line bg-canvas/40 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Schedule check</h3>
            {rows.length > 0 ? (
              <span className="text-xs text-muted">
                {rows.length} {mode === "DAILY" ? "daily session" : "session"}{rows.length === 1 ? "" : "s"}
              </span>
            ) : null}
          </div>
          {rangeError ? (
            <ErrorState message={rangeError} />
          ) : (
            <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface">
              {rows.map((row) => {
                const rowIssues = issues.get(row.key) ?? row.issues;
                const ok = rowIssues.length === 0 && !venueUnavailable;
                return (
                  <li key={row.key} className="px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="text-ink">
                        {row.startsAt && row.endsAt
                          ? `${new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" }).format(row.startsAt)} · ${row.startTime} – ${row.endTime}`
                          : `${row.date || "Date"} · ${row.startTime || "--:--"} – ${row.endTime || "--:--"}`}
                      </span>
                      {ok ? (
                        <span className="shrink-0 rounded-full border border-ok/30 bg-ok-soft px-2 py-0.5 text-[0.68rem] font-semibold text-ok">
                          {venueId && venueReady ? "Available" : "Needs venue"}
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-danger/30 bg-danger-soft px-2 py-0.5 text-[0.68rem] font-semibold text-danger">
                          Needs attention
                        </span>
                      )}
                    </div>
                    {rowIssues.length > 0 ? (
                      <ul className="mt-1.5 flex flex-col gap-0.5 text-xs leading-5 text-danger">
                        {rowIssues.map((issue) => <li key={issue}>{issue}</li>)}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          {hasIssues || venueUnavailable ? (
            <p className="mt-2 text-xs text-danger">
              {venueUnavailable && !hasIssues
                ? "Select a venue and wait for availability to finish loading."
                : "Fix the highlighted issues before requesting this schedule."}
            </p>
          ) : venueId && venueReady ? (
            <p className="mt-2 text-xs font-medium text-ok">Every session fits the venue&apos;s opening hours and has no booking conflicts.</p>
          ) : null}
        </div>

        {manual.error ? <ErrorState message={manual.error} /> : null}
        <div>
          <Button type="submit" pending={manual.pending} disabled={!canSubmit}>
            Request this schedule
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
