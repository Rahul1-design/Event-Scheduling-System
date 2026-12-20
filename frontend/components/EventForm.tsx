"use client";

import { FormEvent, useState } from "react";
import { ErrorState } from "@/components/ErrorState";
import { Icon } from "@/components/Icon";
import { SelectField, TextAreaField, TextField } from "@/components/fields";
import { formatDayKey, formatScheduleEntry, isoToLocalInput, localInputToIso } from "@/lib/format";
import {
  MAX_SCHEDULE_DAYS,
  SCHEDULE_MODE_LABELS,
  buildScheduleRows,
  dateInputFromDate,
  dateInputFromIso,
  durationMinutesForRows,
  evaluateScheduleRows,
  parseTimeInput,
  rowsToSchedulePayload,
  timeInputFromIso,
  type CustomTimes,
  type VenueValidationData,
} from "@/lib/schedule";
import type { EventItem, ScheduleMode, Venue, VenueScheduleData } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";
import { Button } from "./Button";

export type EventValues = {
  title: string;
  description?: string;
  expectedAttendees: number;
  durationMinutes: number;
  scheduleMode: ScheduleMode;
  schedules: Array<{ startsAt: string; endsAt: string }>;
  venueId?: string;
  ticketPrice: number;
  vipTicketPrice: number | null;
  windowStart?: string;
  windowEnd?: string;
};

type EventFormProps = {
  initial?: EventItem;
  submitLabel: string;
  onSubmit: (values: EventValues) => Promise<unknown>;
  onCancel?: () => void;
  allowVenue?: boolean;
};

type ScheduleInit = {
  mode: ScheduleMode;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  customEnabled: boolean;
  customTimes: CustomTimes;
};

const MODES: Array<{ value: ScheduleMode; hint: string }> = [
  { value: "SINGLE", hint: "One date and one time range." },
  { value: "MULTI_DAY", hint: "Continuous span, including overnight." },
  { value: "DAILY", hint: "One session per day across a date range." },
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function tomorrowInput(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return dateInputFromDate(date);
}

function addMinutesToTime(value: string, minutes: number): string {
  const time = parseTimeInput(value) ?? { hour: 9, minute: 0 };
  const total = Math.min(23 * 60 + 59, Math.max(0, time.hour * 60 + time.minute + minutes));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function initialSchedule(initial?: EventItem): ScheduleInit {
  const existing = (initial?.schedules ?? [])
    .filter((entry) => entry.startsAt && entry.endsAt)
    .slice()
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const legacy = initial?.startsAt && initial.endsAt ? [{ startsAt: initial.startsAt, endsAt: initial.endsAt }] : [];
  const schedules = existing.length > 0 ? existing : legacy;
  const fallbackDate = tomorrowInput();
  const fallbackStart = "09:00";
  const fallbackEnd = addMinutesToTime(fallbackStart, initial?.durationMinutes ?? 120);

  if (schedules.length === 0) {
    return {
      mode: initial?.scheduleMode ?? "SINGLE",
      startDate: fallbackDate,
      endDate: fallbackDate,
      startTime: fallbackStart,
      endTime: fallbackEnd,
      customEnabled: false,
      customTimes: {},
    };
  }

  const first = schedules[0];
  const last = schedules[schedules.length - 1];
  const mode = initial?.scheduleMode ?? (schedules.length > 1 ? "DAILY" : "SINGLE");
  const firstDate = dateInputFromIso(first.startsAt);
  const startTime = timeInputFromIso(first.startsAt);
  const endTime = timeInputFromIso(first.endsAt);

  if (mode === "DAILY") {
    const custom: CustomTimes = {};
    for (const entry of schedules) {
      custom[dateInputFromIso(entry.startsAt)] = {
        startTime: timeInputFromIso(entry.startsAt),
        endTime: timeInputFromIso(entry.endsAt),
      };
    }
    const hasCustom = schedules.some(
      (entry) => timeInputFromIso(entry.startsAt) !== startTime || timeInputFromIso(entry.endsAt) !== endTime,
    );
    return {
      mode,
      startDate: firstDate,
      endDate: dateInputFromIso(last.startsAt),
      startTime,
      endTime,
      customEnabled: hasCustom,
      customTimes: custom,
    };
  }

  if (mode === "MULTI_DAY") {
    return {
      mode,
      startDate: firstDate,
      endDate: dateInputFromIso(last.endsAt),
      startTime,
      endTime: timeInputFromIso(last.endsAt),
      customEnabled: false,
      customTimes: {},
    };
  }

  return {
    mode,
    startDate: firstDate,
    endDate: firstDate,
    startTime,
    endTime,
    customEnabled: false,
    customTimes: {},
  };
}

export function EventForm({ initial, submitLabel, onSubmit, onCancel, allowVenue = true }: EventFormProps) {
  const schedule = initialSchedule(initial);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [attendees, setAttendees] = useState(String(initial?.expectedAttendees ?? ""));
  const [price, setPrice] = useState(String(initial ? Number(initial.ticketPrice) : 0));
  const [vipPrice, setVipPrice] = useState(initial?.vipTicketPrice ? String(Number(initial.vipTicketPrice)) : "");
  const [windowStart, setWindowStart] = useState(isoToLocalInput(initial?.windowStart));
  const [windowEnd, setWindowEnd] = useState(isoToLocalInput(initial?.windowEnd));

  const [mode, setMode] = useState<ScheduleMode>(schedule.mode);
  const [startDate, setStartDate] = useState(schedule.startDate);
  const [endDate, setEndDate] = useState(schedule.endDate);
  const [startTime, setStartTime] = useState(schedule.startTime);
  const [endTime, setEndTime] = useState(schedule.endTime);
  const [customEnabled, setCustomEnabled] = useState(schedule.customEnabled);
  const [customTimes, setCustomTimes] = useState<CustomTimes>(schedule.customTimes);
  const [venueId, setVenueId] = useState("");
  const [nowMs] = useState(() => Date.now());

  const venuesQuery = useQuery<{ venues: Venue[] }>(allowVenue ? "/venues" : null);
  const venueScheduleQuery = useQuery<VenueScheduleData>(allowVenue && venueId ? `/venues/${venueId}/schedule` : null);
  const { run, pending, error } = useAction();

  const venues = venuesQuery.data?.venues ?? [];
  const attendeeCount = Number(attendees) || 0;
  const eligibleVenues = venues.filter((venue) => venue.isActive && venue.capacity >= attendeeCount);
  const selectedVenue = venues.find((venue) => venue.id === venueId);

  const { rows, rangeError } = buildScheduleRows({
    mode,
    startDate,
    endDate,
    startTime,
    endTime,
    customTimes: customEnabled ? customTimes : undefined,
  });
  const rangeDates = mode === "DAILY" ? buildScheduleRows({ mode, startDate, endDate, startTime, endTime }).rows.slice(0, MAX_SCHEDULE_DAYS) : [];

  const scheduleReady = Boolean(
    allowVenue && venueId && venueScheduleQuery.data && !venueScheduleQuery.refreshing && !venueScheduleQuery.loading,
  );
  const venueForValidation: VenueValidationData | null = scheduleReady && venueScheduleQuery.data
    ? {
        ...venueScheduleQuery.data,
        isActive: selectedVenue?.isActive,
        capacity: selectedVenue?.capacity,
      }
    : null;
  const venueUnavailable = Boolean(
    allowVenue && venueId && (!scheduleReady || venueScheduleQuery.error || !!venueScheduleQuery.refreshing),
  );
  const issues = evaluateScheduleRows(rows, {
    nowMs,
    attendees: attendeeCount,
    venue: venueForValidation,
  });
  const hasScheduleIssues =
    Boolean(rangeError) || rows.length === 0 || rows.some((row) => (issues.get(row.key)?.length ?? 0) > 0);
  const venueHasIssues = rows.some((row) => (issues.get(row.key)?.length ?? 0) > 0);
  const canSubmit = !hasScheduleIssues && !venueUnavailable;

  function updateDayTime(date: string, field: "startTime" | "endTime", value: string) {
    setCustomTimes((current) => ({
      ...current,
      [date]: { ...(current[date] ?? { startTime, endTime }), [field]: value },
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    void run(() =>
      onSubmit({
        title,
        description: description || undefined,
        expectedAttendees: attendeeCount,
        durationMinutes: durationMinutesForRows(mode, rows),
        scheduleMode: mode,
        schedules: rowsToSchedulePayload(rows),
        venueId: allowVenue && venueId ? venueId : undefined,
        ticketPrice: Number(price),
        vipTicketPrice: vipPrice === "" ? null : Number(vipPrice),
        windowStart: mode === "SINGLE" && windowStart ? localInputToIso(windowStart) : undefined,
        windowEnd: mode === "SINGLE" && windowEnd ? localInputToIso(windowEnd) : undefined,
      }),
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {error ? <ErrorState message={error} /> : null}
      <TextField label="Event title" name="title" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextAreaField label="Description" name="description" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Expected attendees" name="attendees" type="number" required min={1} value={attendees} onChange={(e) => setAttendees(e.target.value)} hint="The venue must hold at least this many people." />
        <TextField label="Ticket price (Rs)" name="price" type="number" required min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} hint="Enter 0 for a free event." />
        <TextField label="VIP ticket price (Rs)" name="vipPrice" type="number" min={0} step="0.01" value={vipPrice} onChange={(e) => setVipPrice(e.target.value)} hint="Leave empty if there are no VIP tickets." />
      </div>

      <fieldset className="rounded-xl border border-line bg-canvas/40 p-4">
        <legend className="px-1 text-sm font-medium text-ink">Scheduling mode</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES.map((option) => {
            const active = mode === option.value;
            return (
              <label
                key={option.value}
                className={`cursor-pointer rounded-xl border p-3 transition-all ${
                  active ? "border-primary bg-accent-soft ring-2 ring-primary/15" : "border-line bg-surface hover:border-accent/60"
                }`}
              >
                <input
                  type="radio"
                  name="scheduleMode"
                  className="sr-only"
                  checked={active}
                  onChange={() => setMode(option.value)}
                />
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span className={`h-2.5 w-2.5 rounded-full ${active ? "bg-primary" : "bg-line-strong"}`} aria-hidden />
                  {SCHEDULE_MODE_LABELS[option.value]}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted">{option.hint}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-xl border border-line bg-canvas/40 p-4">
        <legend className="px-1 text-sm font-medium text-ink">Schedule</legend>
        {mode === "SINGLE" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Start date" name="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <TextField label="Start time" name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <TextField label="End time" name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} hint="Must be after the start time." />
          </div>
        ) : null}

        {mode === "MULTI_DAY" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TextField label="Start date" name="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <TextField label="Start time" name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <TextField label="End date" name="endDate" type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              <TextField label="End time" name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
            <p className="text-xs leading-5 text-muted">
              The venue is occupied continuously from the start date and time until the end date and time, including overnight.
            </p>
          </>
        ) : null}

        {mode === "DAILY" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TextField label="Start date" name="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <TextField label="End date" name="endDate" type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              <TextField label="Daily start time" name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <TextField label="Daily end time" name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} hint="Must be after the start time." />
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
                {rangeDates.length === 0 ? (
                  <p className="text-sm text-muted">Choose a valid date range to customize individual days.</p>
                ) : (
                  <ul className="max-h-64 divide-y divide-line overflow-y-auto">
                    {rangeDates.map((row) => {
                      const values = customTimes[row.date] ?? { startTime, endTime };
                      return (
                        <li key={row.key} className="grid gap-2 py-2.5 sm:grid-cols-[1fr_8.5rem_8.5rem] sm:items-end">
                          <span className="text-sm font-medium text-ink">{formatDayKey(row.date)}</span>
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
                )}
              </div>
            ) : null}
          </>
        ) : null}
      </fieldset>

      {allowVenue ? (
        <fieldset className="flex flex-col gap-3 rounded-xl border border-line bg-canvas/40 p-4">
          <legend className="px-1 text-sm font-medium text-ink">Venue</legend>
          <SelectField
            label="Venue"
            name="venue"
            value={venueId}
            onChange={(e) => setVenueId(e.target.value)}
            disabled={venuesQuery.loading}
            hint={
              venueId
                ? "Every session is checked against this venue's opening hours, closures and existing bookings before saving."
                : "Pick a venue now to validate every session, or save as a draft and choose a venue later."
            }
          >
            <option value="">No venue yet — save as draft</option>
            {eligibleVenues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name} ({venue.city}, {venue.capacity} seats)
              </option>
            ))}
          </SelectField>
          {venuesQuery.loading ? (
            <p className="flex items-center gap-2 text-xs text-muted">
              <Icon name="loader" className="h-3.5 w-3.5 animate-spin" />
              Loading venues...
            </p>
          ) : null}
          {venuesQuery.error ? <ErrorState message={venuesQuery.error} /> : null}
          {!venuesQuery.loading && !venuesQuery.error && attendees && eligibleVenues.length === 0 ? (
            <p className="text-xs leading-5 text-muted">No active venue holds {attendeeCount} people. Lower expected attendees or add a larger venue.</p>
          ) : null}
          {venueId && venueUnavailable && !venueScheduleQuery.error ? (
            <p className="flex items-center gap-2 text-xs text-muted">
              <Icon name="loader" className="h-3.5 w-3.5 animate-spin" />
              Checking venue availability for every session...
            </p>
          ) : null}
          {venueScheduleQuery.error ? <ErrorState message={venueScheduleQuery.error} /> : null}
        </fieldset>
      ) : null}

      <div className="rounded-xl border border-line bg-canvas/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Schedule preview</h3>
          {rows.length > 0 ? (
            <span className="text-xs text-muted">
              {rows.length} {mode === "DAILY" ? "daily session" : "session"}{rows.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
        {rangeError ? (
          <ErrorState message={rangeError} />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted">Choose the dates and times above to preview the schedule.</p>
        ) : (
          <>
            <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface">
              {rows.map((row) => {
                const rowIssues = issues.get(row.key) ?? row.issues;
                const ok = rowIssues.length === 0 && !venueUnavailable;
                const label = row.startsAt && row.endsAt
                  ? formatScheduleEntry(row.startsAt, row.endsAt)
                  : `${formatDayKey(row.date) || row.date}, ${row.startTime || "--:--"} – ${row.endTime || "--:--"}`;
                return (
                  <li key={row.key} className="px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="flex min-w-0 items-start gap-2 text-ink">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-canvas text-[0.65rem] font-semibold text-muted">
                          {row.index + 1}
                        </span>
                        <span className="min-w-0">{label}</span>
                      </span>
                      {ok ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ok/30 bg-ok-soft px-2 py-0.5 text-[0.68rem] font-semibold text-ok">
                          <Icon name="check" className="h-3 w-3" />
                          {venueId ? "Available" : "Ready"}
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-danger/30 bg-danger-soft px-2 py-0.5 text-[0.68rem] font-semibold text-danger">
                          <Icon name="alert-circle" className="h-3 w-3" />
                          Needs attention
                        </span>
                      )}
                    </div>
                    {rowIssues.length > 0 ? (
                      <ul className="mt-1.5 ml-7 flex flex-col gap-0.5 text-xs leading-5 text-danger">
                        {rowIssues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {venueId && !venueUnavailable && !venueHasIssues && !rangeError ? (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-ok">
                <Icon name="check-circle" className="h-3.5 w-3.5" />
                Every session fits the venue&apos;s opening hours and has no booking conflicts.
              </p>
            ) : null}
            {hasScheduleIssues || venueUnavailable ? (
              <p className="mt-2 text-xs text-danger">
                {venueUnavailable && !hasScheduleIssues
                  ? "Waiting for venue availability before this schedule can be saved."
                  : "Fix the highlighted schedule issues before saving."}
              </p>
            ) : null}
          </>
        )}
      </div>

      {mode === "SINGLE" ? (
        <details className="rounded-xl border border-line bg-canvas/40 p-4">
          <summary className="cursor-pointer text-sm font-medium text-ink">Preferred auto-schedule window (optional)</summary>
          <p className="mt-2 mb-3 text-xs leading-5 text-muted">Used only when you later ask the system to find a venue and time automatically.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Earliest start" name="windowStart" type="datetime-local" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} />
            <TextField label="Latest finish" name="windowEnd" type="datetime-local" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} />
          </div>
        </details>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={pending} disabled={!canSubmit}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
