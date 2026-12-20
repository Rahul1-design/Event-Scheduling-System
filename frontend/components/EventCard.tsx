import Link from "next/link";
import { formatMoney, formatRange } from "@/lib/format";
import type { EventItem } from "@/lib/types";
import { Icon } from "./Icon";
import { StatusBadge } from "./StatusBadge";

export function EventCard({ event }: { event: EventItem }) {
  const capacity = event.venue?.capacity ?? 0;
  const hasSeats = event.seatsAvailable !== null && capacity > 0;
  const taken = hasSeats ? Math.max(0, capacity - (event.seatsAvailable ?? 0)) : 0;
  const pct = hasSeats ? Math.min(100, Math.round((taken / capacity) * 100)) : 0;
  const schedules = (event.schedules ?? [])
    .slice()
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const start = event.startsAt ?? schedules[0]?.startsAt ?? null;
  const end = event.endsAt ?? schedules[schedules.length - 1]?.endsAt ?? null;
  const sessionNote = event.scheduleMode === "DAILY" && schedules.length > 1 ? ` · ${schedules.length} sessions` : "";

  return (
    <Link
      href={`/events/${event.id}`}
      className="card-surface lift group flex h-full flex-col rounded-2xl p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-strong transition-transform duration-300 group-hover:scale-105">
          <Icon name="calendar-days" className="h-[1.15rem] w-[1.15rem]" />
        </span>
        <StatusBadge status={event.phase} />
      </div>

      <h2 className="mt-4 font-display text-xl leading-tight font-bold tracking-tight text-ink group-hover:text-accent-strong">
        {event.title}
      </h2>

      <div className="mt-3 flex flex-col gap-1.5 text-sm text-muted">
        <span className="flex items-start gap-2">
          <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong/80" />
          {start && end ? `${formatRange(start, end)}${sessionNote}` : "Not scheduled yet"}
        </span>
        <span className="flex items-start gap-2">
          <Icon name="map-pin" className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong/80" />
          {event.venue ? `${event.venue.name}, ${event.venue.city}` : "Venue not assigned yet"}
        </span>
      </div>

      <div className="mt-auto pt-5">
        {hasSeats ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-body">
                {event.seatsAvailable} of {capacity} seats left
              </span>
              <span className="text-muted">{pct}% taken</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink">{event.expectedAttendees} people expected</p>
        )}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
          <span className="font-semibold text-ink">{formatMoney(event.ticketPrice)}</span>
          <span className="text-xs text-muted">By {event.organizer.name}</span>
        </div>
      </div>
    </Link>
  );
}
