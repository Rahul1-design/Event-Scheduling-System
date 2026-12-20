"use client";

import { useEffect, useId, useState } from "react";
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

const dayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const TICK_STEP_HOURS = 2;
const GRID_TICKS = Array.from({ length: 24 / TICK_STEP_HOURS + 1 }, (_, index) => index * TICK_STEP_HOURS);
const LABEL_TICKS = Array.from({ length: 24 / 4 + 1 }, (_, index) => index * 4);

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

const segmentLabel: Record<SegmentKind, string> = {
  available: "Available",
  booked: "Booked",
  closed: "Closed",
};

const segmentClass: Record<SegmentKind, string> = {
  available: "cursor-pointer appearance-none border-0 border-x border-accent/40 p-0 transition-colors",
  booked: "hatched cursor-pointer appearance-none border-0 border-x border-danger/30 p-0 transition-opacity",
  closed: "cursor-pointer appearance-none border-0 border-x border-danger/40 bg-danger-soft p-0 transition-opacity",
};

/**
 * One lane per day showing published availability and special opening hours
 * (teal), booked time (hatched), closures (red) and, optionally, one or more
 * proposed slots. Each lane also lists its windows as text for accessibility.
 */
export function VenueTimeline({
  availability,
  busy,
  proposed = null,
  specialHours = [],
  closures = [],
  maxDays = 10,
}: VenueTimelineProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const tooltipBaseId = useId();
  const proposedList = proposed ? (Array.isArray(proposed) ? proposed : [proposed]) : [];

  useEffect(() => {
    if (!activeId) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveId(null);
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-timeline-segment]")) return;
      setActiveId(null);
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [activeId]);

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

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm border border-accent bg-accent-soft" /> Open
        </li>
        <li className="flex items-center gap-1.5">
          <span className="hatched h-3 w-5 rounded-sm border border-line" /> Booked
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm border border-danger/40 bg-danger-soft" /> Closed
        </li>
        {proposedList.length > 0 ? (
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-sm bg-accent" /> Your selection
          </li>
        ) : null}
      </ul>
      {visible.map(([dayStart, dayEnd]) => {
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
        const activeSegment = segments.find((segment) => segment.id === activeId) ?? null;
        const tooltipId = `${tooltipBaseId}-${dayStart}`;
        const tooltipCenter = activeSegment ? activeSegment.left + activeSegment.width / 2 : 50;

        return (
          <div key={dayStart} className="grid gap-1 sm:grid-cols-[8rem_1fr] sm:items-center sm:gap-3">
            <div className="text-sm font-medium text-ink">{dayLabel.format(dayStart)}</div>
            <div className="relative">
              <div
                role="group"
                aria-label={`${dayLabel.format(dayStart)}: available ${summary || "none"}${closedSummary ? `, closed ${closedSummary}` : ""}`}
                className="relative h-7 overflow-hidden rounded-sm border border-line bg-canvas"
              >
                <div aria-hidden className="pointer-events-none absolute inset-0">
                  {GRID_TICKS.filter((hour) => hour > 0 && hour < 24).map((hour) => (
                    <span
                      key={hour}
                      className={`absolute inset-y-0 w-px -translate-x-1/2 ${
                        hour % 4 === 0 ? "bg-line-strong/80" : "bg-line/70"
                      } ${tickVisibility(hour)}`}
                      style={{ left: `${tickPosition(hour, dayStart, dayEnd)}%` }}
                    />
                  ))}
                </div>
                {segments.map((segment) => {
                  const active = activeId === segment.id;
                  return (
                    <button
                      key={segment.id}
                      type="button"
                      data-timeline-segment
                      aria-label={`${segmentLabel[segment.kind]} ${dayLabel.format(dayStart)} ${formatClock(segment.start, dayStart, dayEnd)} to ${formatClock(segment.end, dayStart, dayEnd)}, duration ${formatDuration(segment.end - segment.start)}`}
                      aria-describedby={active ? tooltipId : undefined}
                      onPointerEnter={(event) => {
                        if (event.pointerType === "mouse") setActiveId(segment.id);
                      }}
                      onPointerLeave={(event) => {
                        if (event.pointerType === "mouse") setActiveId((current) => (current === segment.id ? null : current));
                      }}
                      onFocus={() => setActiveId(segment.id)}
                      onClick={() => setActiveId(segment.id)}
                      onBlur={(event) => {
                        if (!(event.relatedTarget instanceof Element) || !event.relatedTarget.closest("[data-timeline-segment]")) {
                          setActiveId((current) => (current === segment.id ? null : current));
                        }
                      }}
                      className={`absolute inset-y-0 ${segmentClass[segment.kind]} ${
                        segment.kind === "available"
                          ? active
                            ? "bg-accent/25"
                            : "bg-accent-soft hover:bg-accent/20"
                          : active
                            ? "opacity-100"
                            : segment.kind === "booked"
                              ? "hover:opacity-100"
                              : ""
                      }`}
                      style={{ left: `${segment.left}%`, width: `${segment.width}%` }}
                    />
                  );
                })}
                {picks.map((pick, index) => (
                  <span
                    key={`${pick.start}-${index}`}
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0.5 z-10 rounded-sm bg-accent"
                    style={{ left: `${pick.left}%`, width: `${pick.width}%` }}
                  />
                ))}
              </div>

              {activeSegment ? (
                <div
                  id={tooltipId}
                  role="tooltip"
                  className="pointer-events-none absolute -top-2 z-30 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-ink shadow-xl"
                  style={{ left: `clamp(7rem, ${tooltipCenter}%, calc(100% - 7rem))` }}
                >
                  <p className="flex items-center gap-1.5 font-semibold">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        activeSegment.kind === "available" ? "bg-accent" : "bg-danger"
                      }`}
                      aria-hidden
                    />
                    {segmentLabel[activeSegment.kind]}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-body">
                    {formatClock(activeSegment.start, dayStart, dayEnd)} – {formatClock(activeSegment.end, dayStart, dayEnd)}
                  </p>
                  <p className="mt-0.5 text-muted">Duration: {formatDuration(activeSegment.end - activeSegment.start)}</p>
                </div>
              ) : null}

              <div className="relative mt-1 h-4 text-muted" aria-hidden>
                {LABEL_TICKS.map((hour) => (
                  <span
                    key={hour}
                    className={`absolute top-0 text-[0.625rem] leading-none whitespace-nowrap tabular-nums sm:text-[0.68rem] ${
                      hour === 0 ? "" : hour === 24 ? "-translate-x-full" : "-translate-x-1/2"
                    } ${hour === 4 || hour === 12 || hour === 20 ? "max-[320px]:hidden" : ""}`}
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
      {ordered.length > visible.length ? (
        <p className="text-xs text-muted">Showing the first {visible.length} days with availability.</p>
      ) : null}
    </div>
  );
}
