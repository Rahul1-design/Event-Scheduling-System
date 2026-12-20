"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "./Icon";

export type CalendarEvent = {
  id: string;
  title: string;
  startsAt: string | null;
  endsAt?: string | null;
  schedules?: Array<{ startsAt: string; endsAt?: string | null }>;
  status: string;
  href?: string;
  meta?: string;
};

type Tone = "ok" | "caution" | "accent" | "danger" | "neutral";

const statusMeta: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_APPROVAL: { label: "Awaiting approval", tone: "caution" },
  SCHEDULED: { label: "Scheduled", tone: "ok" },
  UPCOMING: { label: "Scheduled", tone: "ok" },
  IN_PROGRESS: { label: "Happening now", tone: "accent" },
  AWAITING_OUTCOME: { label: "Awaiting outcome", tone: "caution" },
  COMPLETED: { label: "Completed", tone: "ok" },
  NOT_HELD: { label: "Did not happen", tone: "neutral" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  CONFIRMED: { label: "Confirmed", tone: "ok" },
  PENDING: { label: "Pending", tone: "caution" },
  WAITLISTED: { label: "Waitlisted", tone: "caution" },
};

const chipTone: Record<Tone, string> = {
  ok: "border-ok/25 bg-ok-soft text-ok",
  caution: "border-caution/25 bg-caution-soft text-caution",
  accent: "border-accent/30 bg-accent-soft text-accent-strong",
  danger: "border-danger/25 bg-danger-soft text-danger",
  neutral: "border-line bg-canvas text-muted",
};

const dotTone: Record<Tone, string> = {
  ok: "bg-ok",
  caution: "bg-caution",
  accent: "bg-accent",
  danger: "bg-danger",
  neutral: "bg-muted",
};

const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const fullDayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const shortTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function metaFor(status: string) {
  return statusMeta[status] ?? { label: status.replaceAll("_", " ").toLowerCase(), tone: "neutral" as Tone };
}

type NormalizedEvent = CalendarEvent & { start: Date; end: Date | null };

function eventRange(event: NormalizedEvent) {
  if (!event.end) return timeLabel.format(event.start);
  const isMidnight =
    event.end.getHours() === 0 && event.end.getMinutes() === 0 && event.end.getSeconds() === 0 && event.end.getMilliseconds() === 0;
  const endLabel = isMidnight ? "24:00" : timeLabel.format(event.end);
  return `${timeLabel.format(event.start)} – ${endLabel}`;
}

export function ScheduleCalendar({
  events,
  className = "",
}: {
  events: CalendarEvent[];
  className?: string;
}) {
  const normalized = useMemo<NormalizedEvent[]>(() => {
    const result: NormalizedEvent[] = [];
    for (const event of events) {
      const stored = (event.schedules ?? []).filter((slot) => {
        const start = new Date(slot.startsAt);
        return !Number.isNaN(start.getTime());
      });
      const slots = stored.length > 0
        ? stored
        : event.startsAt
          ? [{ startsAt: event.startsAt, endsAt: event.endsAt ?? null }]
          : [];
      for (const slot of slots) {
        const start = new Date(slot.startsAt);
        if (Number.isNaN(start.getTime())) continue;
        const rawEnd = slot.endsAt ? new Date(slot.endsAt) : null;
        const end = rawEnd && !Number.isNaN(rawEnd.getTime()) && rawEnd.getTime() > start.getTime() ? rawEnd : null;
        if (!end) {
          result.push({ ...event, id: `${event.id}#${result.length}`, start, end: null });
          continue;
        }
        const cursor = new Date(start);
        cursor.setHours(0, 0, 0, 0);
        while (cursor.getTime() < end.getTime()) {
          const next = new Date(cursor);
          next.setDate(next.getDate() + 1);
          const segmentStart = new Date(Math.max(start.getTime(), cursor.getTime()));
          const segmentEnd = new Date(Math.min(end.getTime(), next.getTime()));
          if (segmentEnd.getTime() > segmentStart.getTime()) {
            result.push({ ...event, id: `${event.id}#${result.length}`, start: segmentStart, end: segmentEnd });
          }
          cursor.setTime(next.getTime());
        }
      }
    }
    return result;
  }, [events]);

  const statuses = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of normalized) counts.set(event.status, (counts.get(event.status) ?? 0) + 1);
    return [...counts.entries()].map(([status, count]) => ({ status, count, ...metaFor(status) }));
  }, [normalized]);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const filtered = useMemo(
    () => (statusFilter === "ALL" ? normalized : normalized.filter((event) => event.status === statusFilter)),
    [normalized, statusFilter],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, NormalizedEvent[]>();
    for (const event of filtered) {
      const key = dateKey(event.start);
      const list = map.get(key) ?? [];
      list.push(event);
      list.sort((a, b) => a.start.getTime() - b.start.getTime());
      map.set(key, list);
    }
    return map;
  }, [filtered]);

  const today = new Date();
  const todayKey = dateKey(today);

  const [cursor, setCursor] = useState(() => {
    const upcoming = normalized.find((event) => event.start.getTime() >= today.getTime()) ?? normalized[0];
    const base = upcoming?.start ?? today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    const upcoming = normalized.find((event) => event.start.getTime() >= today.getTime()) ?? normalized[0];
    return upcoming ? dateKey(upcoming.start) : todayKey;
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const offset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const dayNumber = index - offset + 1;
    const date = new Date(year, month, dayNumber);
    return { date, inMonth: dayNumber >= 1 && dayNumber <= daysInMonth };
  });

  const selectedEvents = selectedKey ? (eventsByDay.get(selectedKey) ?? []) : [];
  const selectedDate = selectedKey ? new Date(`${selectedKey}T12:00:00`) : null;

  function moveMonth(delta: number) {
    setCursor((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
    setSelectedKey(null);
  }

  function jumpToToday() {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedKey(todayKey);
  }

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
            <Icon name="calendar-days" className="h-[1.1rem] w-[1.1rem]" />
          </span>
          <div>
            <p className="font-display text-xl font-bold tracking-tight text-ink">{monthLabel.format(cursor)}</p>
            <p className="text-xs text-muted">{filtered.length} session{filtered.length === 1 ? "" : "s"} in view</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:border-accent hover:bg-canvas"
          >
            <Icon name="chevron-left" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={jumpToToday}
            className="h-9 cursor-pointer rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:bg-canvas"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:border-accent hover:bg-canvas"
          >
            <Icon name="chevron-right" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {statuses.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter calendar by status">
          <button
            type="button"
            aria-pressed={statusFilter === "ALL"}
            onClick={() => setStatusFilter("ALL")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              statusFilter === "ALL" ? "border-primary bg-primary text-primary-contrast" : "border-line bg-surface text-muted hover:border-accent hover:text-ink"
            }`}
          >
            All
            <span className="opacity-70">{normalized.length}</span>
          </button>
          {statuses.map((status) => {
            const active = statusFilter === status.status;
            return (
              <button
                key={status.status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(active ? "ALL" : status.status)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                  active ? "border-primary bg-accent-soft text-accent-strong shadow-sm" : "border-line bg-surface text-body hover:border-accent"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dotTone[status.tone]}`} aria-hidden />
                {status.label}
                <span className="opacity-70">{status.count}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="rounded-2xl border border-line bg-surface p-2 sm:p-3">
          <div className="grid grid-cols-7 pb-1.5 text-center text-[0.68rem] font-semibold tracking-wide text-muted uppercase">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map(({ date, inMonth }) => {
              const key = dateKey(date);
              const list = eventsByDay.get(key) ?? [];
              const isToday = key === todayKey;
              const selected = key === selectedKey;
              return (
                <div
                  key={key}
                  onClick={() => inMonth && setSelectedKey(key)}
                  className={`relative min-h-[5.5rem] rounded-xl border p-1.5 transition-colors sm:min-h-[6.75rem] sm:p-2 ${
                    inMonth ? "cursor-pointer bg-surface hover:border-accent/50" : "bg-canvas/30"
                  } ${selected ? "border-primary ring-2 ring-primary/15" : inMonth ? "border-line" : "border-transparent"} ${!inMonth ? "text-muted/50" : ""}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={!inMonth}
                      aria-label={fullDayLabel.format(date)}
                      aria-pressed={selected}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (inMonth) setSelectedKey(key);
                      }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                        isToday
                          ? "bg-primary text-primary-contrast shadow-sm"
                          : inMonth
                            ? "text-ink hover:bg-canvas"
                            : "cursor-default text-muted/50"
                      }`}
                    >
                      {date.getDate()}
                    </button>
                    {list.length > 0 ? <span className="hidden text-[0.65rem] text-muted sm:inline">{list.length}</span> : null}
                  </div>

                  <div className="mt-1 flex flex-col gap-1">
                    {list.slice(0, 2).map((event) => {
                      const meta = metaFor(event.status);
                      const chipClass = `group relative flex w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-left text-[0.66rem] font-medium transition-colors sm:text-[0.7rem] ${chipTone[meta.tone]}`;
                      const inner = (
                        <>
                          <span className="hidden shrink-0 opacity-75 sm:inline">{shortTime.format(event.start)}</span>
                          <span className="truncate">{event.title}</span>
                          <span className="pointer-events-none absolute top-full left-1/2 z-40 mt-1.5 hidden w-52 -translate-x-1/2 rounded-xl border border-line bg-elevated p-3 text-left text-xs shadow-2xl group-hover:block">
                            <span className="block font-semibold text-ink">{event.title}</span>
                            <span className="mt-1 block text-[0.72rem] text-muted">{eventRange(event)}</span>
                            {event.meta ? <span className="mt-0.5 block text-[0.72rem] text-muted">{event.meta}</span> : null}
                            <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.68rem] font-semibold ${chipTone[meta.tone]}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${dotTone[meta.tone]}`} aria-hidden />
                              {meta.label}
                            </span>
                          </span>
                        </>
                      );
                      return event.href ? (
                        <Link
                          key={event.id}
                          href={event.href}
                          onClick={(clickEvent) => clickEvent.stopPropagation()}
                          className={chipClass}
                          aria-label={`${event.title}, ${eventRange(event)}, ${meta.label}`}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <div key={event.id} className={chipClass} title={`${event.title} · ${eventRange(event)} · ${meta.label}`}>
                          {inner}
                        </div>
                      );
                    })}
                    {list.length > 2 ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedKey(key);
                        }}
                        className="cursor-pointer rounded px-1 text-left text-[0.66rem] font-semibold text-muted transition-colors hover:text-accent-strong"
                      >
                        +{list.length - 2} more
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="rounded-2xl border border-line bg-canvas/50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Icon name="clock" className="h-4 w-4 text-accent-strong" />
            <h3 className="font-display text-base font-bold tracking-tight text-ink">
              {selectedDate ? fullDayLabel.format(selectedDate) : "Select a day"}
            </h3>
          </div>
          {selectedEvents.length === 0 ? (
            <p className="text-sm leading-6 text-muted">
              {selectedKey ? "No events match this day. Choose another date or change the status filter." : "Pick a date on the calendar to see its events."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {selectedEvents.map((event) => {
                const meta = metaFor(event.status);
                return (
                  <li key={event.id} className="rounded-xl border border-line bg-surface p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{event.title}</p>
                      <span className={`h-2 w-2 shrink-0 translate-y-1 rounded-full ${dotTone[meta.tone]}`} title={meta.label} />
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <Icon name="clock" className="h-3.5 w-3.5" />
                      {eventRange(event)}
                    </p>
                    {event.meta ? (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        <Icon name="map-pin" className="h-3.5 w-3.5" />
                        {event.meta}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[0.68rem] font-semibold ${chipTone[meta.tone]}`}>{meta.label}</span>
                      {event.href ? (
                        <Link href={event.href} className="inline-flex items-center gap-1 text-xs font-semibold text-accent-strong hover:underline">
                          View
                          <Icon name="arrow-right" className="h-3.5 w-3.5" />
                        </Link>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
