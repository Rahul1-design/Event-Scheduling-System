"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import type { Availability, BusyBlock, VenueClosure, VenueSpecialHours } from "@/lib/types";

type Proposed = { startsAt: string; endsAt: string };

type VenueTimelineProps = {
  availability: Pick<Availability, "startsAt" | "endsAt">[];
  busy: BusyBlock[];
  proposed?: Proposed | Proposed[] | null;
  specialHours?: Pick<VenueSpecialHours, "startsAt" | "endsAt">[];
  closures?: Pick<VenueClosure, "startsAt" | "endsAt">[];
  maxDays?: number;
};

type ClippedSegment = { left: number; width: number; start: number; end: number };
type SegmentKind = "available" | "booked" | "closed";
type TimelineSegment = ClippedSegment & { id: string; kind: SegmentKind };
type DayData = {
  dayStart: number;
  dayEnd: number;
  picks: ClippedSegment[];
  summary: string;
  closedSummary: string;
  segments: TimelineSegment[];
};
type ActiveState = { id: string; top: number; left: number; below: boolean };

const dayLabel = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const fullDateLabel = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const monthDayLabel = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" });
const monthDayYearLabel = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });
const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const TICK_STEP_HOURS = 2;
const GRID_TICKS = Array.from({ length: 24 / TICK_STEP_HOURS + 1 }, (_, index) => index * TICK_STEP_HOURS);
const LABEL_STEP_HOURS = 4;
const LABEL_TICKS = Array.from({ length: 24 / LABEL_STEP_HOURS + 1 }, (_, index) => index * LABEL_STEP_HOURS);

function startOfDay(ms: number): number {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function nextDay(dayStart: number): number {
  const date = new Date(dayStart);
  date.setDate(date.getDate() + 1);
  return date.getTime();
}

function clip(startsAt: string, endsAt: string, dayStart: number, dayEnd: number): ClippedSegment | null {
  const start = Math.max(new Date(startsAt).getTime(), dayStart);
  const end = Math.min(new Date(endsAt).getTime(), dayEnd);
  if (end <= start) return null;
  const span = dayEnd - dayStart;
  return { left: ((start - dayStart) / span) * 100, width: ((end - start) / span) * 100, start, end };
}

function tickPosition(hour: number, dayStart: number, dayEnd: number): number {
  const date = new Date(dayStart);
  date.setHours(hour, 0, 0, 0);
  const position = ((date.getTime() - dayStart) / (dayEnd - dayStart)) * 100;
  return Math.min(100, Math.max(0, position));
}

function tickVisibility(hour: number): string {
  if (hour % 4 === 0) return "";
  if (hour % 2 === 0) return "hidden sm:block";
  return "hidden lg:block";
}

function formatClock(ms: number, dayStart: number, dayEnd: number): string {
  if (ms <= dayStart) return "00:00";
  if (ms >= dayEnd) return "24:00";
  return timeLabel.format(ms);
}

function formatDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (minutes > 0) parts.push(`${minutes} minute${minutes === 1 ? "" : "s"}`);
  return parts.join(" ");
}

function formatDateRange(startMs: number, endMs: number): string {
  const start = new Date(startMs);
  const end = new Date(endMs);
  if (startMs === endMs) return monthDayYearLabel.format(start);
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) return `${monthDayLabel.format(start)} – ${end.getDate()}, ${end.getFullYear()}`;
  if (sameYear) return `${monthDayLabel.format(start)} – ${monthDayLabel.format(end)}, ${end.getFullYear()}`;
  return `${monthDayYearLabel.format(start)} – ${monthDayYearLabel.format(end)}`;
}

const segmentLabel: Record<SegmentKind, string> = {
  available: "Open",
  booked: "Booked",
  closed: "Closed",
};

const segmentClass: Record<SegmentKind, string> = {
  available:
    "cursor-pointer appearance-none border-0 border-x border-ok/35 bg-timeline-open p-0 transition-[filter,box-shadow] hover:brightness-[0.97]",
  booked:
    "timeline-booked cursor-pointer appearance-none border-0 border-x border-accent/55 p-0 transition-[filter,box-shadow] hover:brightness-[0.97]",
  closed:
    "cursor-pointer appearance-none border-0 border-x border-line-strong bg-timeline-closed p-0 transition-[filter,box-shadow] hover:brightness-[0.97]",
};

const swatchClass: Record<SegmentKind, string> = {
  available: "border-ok/40 bg-timeline-open",
  booked: "timeline-booked border-accent/55",
  closed: "border-line-strong bg-timeline-closed",
};

function SegmentDetails({ segment, dayStart, dayEnd }: { segment: TimelineSegment; dayStart: number; dayEnd: number }) {
  return (
    <>
      <p className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
        <span className={`h-4 w-6 shrink-0 rounded-sm border ${swatchClass[segment.kind]}`} aria-hidden />
        {segmentLabel[segment.kind]}
      </p>
      <p className="mt-2 text-sm leading-snug text-body">{fullDateLabel.format(dayStart)}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-sm leading-snug text-body">
        <span>
          <span className="font-sans text-muted">Start </span>
          {formatClock(segment.start, dayStart, dayEnd)}
        </span>
        <span className="text-muted" aria-hidden>
          ·
        </span>
        <span>
          <span className="font-sans text-muted">End </span>
          {formatClock(segment.end, dayStart, dayEnd)}
        </span>
      </p>
      <p className="mt-1 text-sm text-muted">Duration: {formatDuration(segment.end - segment.start)}</p>
    </>
  );
}

/**
 * One lane per day showing published availability and special opening hours
 * (green), booked time (terracotta stripes), closures (grey) and, optionally,
 * one or more proposed slots. Each lane also lists its windows as text for
 * accessibility.
 */
export function VenueTimeline({
  availability,
  busy,
  proposed = null,
  specialHours = [],
  closures = [],
  maxDays = 10,
}: VenueTimelineProps) {
  const [active, setActive] = useState<ActiveState | null>(null);
  const activeId = active?.id ?? null;
  const detailsBaseId = useId();
  const desktopTooltipId = `${detailsBaseId}-tooltip`;
  const mobileDetailsId = `${detailsBaseId}-details`;
  const proposedList = proposed ? (Array.isArray(proposed) ? proposed : [proposed]) : [];

  useEffect(() => {
    if (!activeId) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActive(null);
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-timeline-segment], [data-timeline-details]")) return;
      setActive(null);
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [activeId]);

  function activate(id: string, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const halfWidth = Math.min(148, window.innerWidth / 2 - 8);
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(center, halfWidth), window.innerWidth - halfWidth);
    const below = rect.top < 156;
    setActive({
      id,
      left,
      below,
      top: below ? rect.bottom + 8 : rect.top - 8,
    });
  }

  const days = new Map<number, number>();
  for (const window of [...availability, ...specialHours, ...closures]) {
    let day = startOfDay(new Date(window.startsAt).getTime());
    const end = new Date(window.endsAt).getTime();
    while (day < end) {
      days.set(day, nextDay(day));
      day = nextDay(day);
    }
  }
  const ordered = [...days.entries()].sort((a, b) => a[0] - b[0]);
  const visible = ordered.slice(0, maxDays);

  if (ordered.length === 0) {
    return <p className="text-sm text-muted">No availability has been published for this venue yet.</p>;
  }

  const dayData: DayData[] = visible.map(([dayStart, dayEnd]) => {
    const windows = [...availability, ...specialHours]
      .map((window) => clip(window.startsAt, window.endsAt, dayStart, dayEnd))
      .filter((segment): segment is ClippedSegment => segment !== null);
    const taken = busy
      .map((block) => clip(block.startsAt, block.endsAt, dayStart, dayEnd))
      .filter((segment): segment is ClippedSegment => segment !== null);
    const closed = closures
      .map((closure) => clip(closure.startsAt, closure.endsAt, dayStart, dayEnd))
      .filter((segment): segment is ClippedSegment => segment !== null);
    const picks = proposedList
      .map((slot) => clip(slot.startsAt, slot.endsAt, dayStart, dayEnd))
      .filter((segment): segment is ClippedSegment => segment !== null);
    const summary = windows
      .map((w) => `${formatClock(w.start, dayStart, dayEnd)} to ${formatClock(w.end, dayStart, dayEnd)}`)
      .join(", ");
    const closedSummary = closed
      .map((w) => `${formatClock(w.start, dayStart, dayEnd)} to ${formatClock(w.end, dayStart, dayEnd)}`)
      .join(", ");
    const segments: TimelineSegment[] = [
      ...windows.map((segment, index) => ({ ...segment, id: `available-${dayStart}-${index}`, kind: "available" as const })),
      ...taken.map((segment, index) => ({ ...segment, id: `booked-${dayStart}-${index}`, kind: "booked" as const })),
      ...closed.map((segment, index) => ({ ...segment, id: `closed-${dayStart}-${index}`, kind: "closed" as const })),
    ];
    return { dayStart, dayEnd, picks, summary, closedSummary, segments };
  });

  const activeDay = activeId
    ? (dayData.find((day) => day.segments.some((segment) => segment.id === activeId)) ?? null)
    : null;
  const activeSegment = activeDay && activeId
    ? (activeDay.segments.find((segment) => segment.id === activeId) ?? null)
    : null;
  const rangeLabel = formatDateRange(dayData[0].dayStart, dayData[dayData.length - 1].dayStart);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">Venue availability</p>
          <h3 className="font-display text-xl leading-tight font-bold tracking-tight text-ink">{rangeLabel}</h3>
        </div>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-body" aria-label="Legend">
          <li className="flex items-center gap-2">
            <span className={`h-4 w-6 rounded-sm border ${swatchClass.available}`} aria-hidden /> Open
          </li>
          <li className="flex items-center gap-2">
            <span className={`h-4 w-6 rounded-sm border ${swatchClass.booked}`} aria-hidden /> Booked
          </li>
          <li className="flex items-center gap-2">
            <span className={`h-4 w-6 rounded-sm border ${swatchClass.closed}`} aria-hidden /> Closed
          </li>
          {proposedList.length > 0 ? (
            <li className="flex items-center gap-2">
              <span className="h-4 w-6 rounded-sm border border-accent bg-accent" aria-hidden /> Your selection
            </li>
          ) : null}
        </ul>
      </div>

      <div
        role="region"
        aria-label="Availability timeline"
        tabIndex={0}
        className="overflow-x-auto overscroll-x-contain pb-2"
      >
        <div className="flex min-w-[43rem] flex-col gap-3">
          {dayData.map(({ dayStart, dayEnd, picks, summary, closedSummary, segments }) => {
            return (
              <div key={dayStart} className="grid grid-cols-[8.25rem_minmax(0,1fr)]">
                <div className="sticky left-0 z-20 bg-surface pr-3">
                  <div className="flex h-9 items-center text-sm font-medium whitespace-nowrap text-ink">
                    {dayLabel.format(dayStart)}
                  </div>
                </div>
                <div className="relative">
                  <div
                    role="group"
                    aria-label={`${dayLabel.format(dayStart)}: available ${summary || "none"}${closedSummary ? `, closed ${closedSummary}` : ""}`}
                    className="relative h-9 overflow-hidden rounded-lg border border-line bg-canvas"
                  >
                    {segments.map((segment) => {
                      const isActive = activeId === segment.id;
                      return (
                        <button
                          key={segment.id}
                          type="button"
                          data-timeline-segment
                          aria-label={`${segmentLabel[segment.kind]} ${fullDateLabel.format(dayStart)} ${formatClock(segment.start, dayStart, dayEnd)} to ${formatClock(segment.end, dayStart, dayEnd)}, duration ${formatDuration(segment.end - segment.start)}`}
                          onPointerEnter={(event) => {
                            if (event.pointerType === "mouse") activate(segment.id, event.currentTarget);
                          }}
                          onPointerLeave={(event) => {
                            if (event.pointerType === "mouse") {
                              setActive((current) => (current?.id === segment.id ? null : current));
                            }
                          }}
                          onFocus={(event) => activate(segment.id, event.currentTarget)}
                          onClick={(event) => activate(segment.id, event.currentTarget)}
                          onBlur={(event) => {
                            if (!(event.relatedTarget instanceof Element) || !event.relatedTarget.closest("[data-timeline-segment]")) {
                              setActive((current) => (current?.id === segment.id ? null : current));
                            }
                          }}
                          className={`absolute inset-y-0 ${segmentClass[segment.kind]} ${
                            isActive ? "z-20 shadow-[inset_0_0_0_2px_rgba(19,33,60,0.45)]" : ""
                          }`}
                          style={{ left: `${segment.left}%`, width: `${segment.width}%` }}
                        />
                      );
                    })}
                    <div aria-hidden className="pointer-events-none absolute inset-0 z-10">
                      {GRID_TICKS.filter((hour) => hour > 0 && hour < 24).map((hour) => (
                        <span
                          key={hour}
                          className={`absolute inset-y-0 w-px -translate-x-1/2 ${
                            hour % 4 === 0 ? "bg-ink/[0.12]" : "bg-ink/[0.06]"
                          } ${tickVisibility(hour)}`}
                          style={{ left: `${tickPosition(hour, dayStart, dayEnd)}%` }}
                        />
                      ))}
                    </div>
                    {picks.map((pick, index) => (
                      <span
                        key={`${pick.start}-${index}`}
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0.5 z-30 rounded-sm bg-accent"
                        style={{ left: `${pick.left}%`, width: `${pick.width}%` }}
                      />
                    ))}
                  </div>

                  <div className="relative mt-1.5 h-5 text-muted" aria-hidden>
                    {LABEL_TICKS.map((hour) => (
                      <span
                        key={hour}
                        className={`absolute top-0 text-sm leading-none whitespace-nowrap tabular-nums ${
                          hour === 0 ? "" : hour === 24 ? "-translate-x-full" : "-translate-x-1/2"
                        }`}
                        style={{ left: `${tickPosition(hour, dayStart, dayEnd)}%` }}
                      >
                        {`${String(hour).padStart(2, "0")}:00`}
                      </span>
                    ))}
                  </div>
                  <p className="sr-only">Available {summary || "none"}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-sm text-muted lg:hidden">Tap a coloured bar to see its exact start and end times.</p>
      {ordered.length > visible.length ? (
        <p className="text-sm text-muted">Showing the first {visible.length} days with availability.</p>
      ) : null}

      {active && activeDay && activeSegment
        ? createPortal(
            <>
              <div
                id={desktopTooltipId}
                role="tooltip"
                className="pointer-events-none fixed z-[100] hidden w-max max-w-72 rounded-xl border border-line bg-elevated px-3.5 py-3 text-ink shadow-xl lg:block"
                style={{
                  top: active.top,
                  left: active.left,
                  transform: `translate(-50%, ${active.below ? "0" : "-100%"})`,
                }}
              >
                <SegmentDetails segment={activeSegment} dayStart={activeDay.dayStart} dayEnd={activeDay.dayEnd} />
              </div>
              <div
                id={mobileDetailsId}
                data-timeline-details
                aria-live="polite"
                className="fixed inset-x-3 bottom-3 z-[100] rounded-2xl border border-line bg-elevated p-4 shadow-2xl lg:hidden"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <SegmentDetails segment={activeSegment} dayStart={activeDay.dayStart} dayEnd={activeDay.dayEnd} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActive(null)}
                    className="shrink-0 rounded-lg border border-line bg-surface px-2.5 py-1 text-sm font-medium text-ink hover:bg-canvas"
                  >
                    Close
                  </button>
                </div>
              </div>
            </>,
            document.body,
          )
        : null}
    </div>
  );
}
