import type { Availability, BusyBlock } from "@/lib/types";

type Proposed = { startsAt: string; endsAt: string } | null;

type VenueTimelineProps = {
  availability: Pick<Availability, "startsAt" | "endsAt">[];
  busy: BusyBlock[];
  proposed?: Proposed;
  maxDays?: number;
};

const dayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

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

function clip(startsAt: string, endsAt: string, dayStart: number, dayEnd: number) {
  const start = Math.max(new Date(startsAt).getTime(), dayStart);
  const end = Math.min(new Date(endsAt).getTime(), dayEnd);
  if (end <= start) return null;
  const span = dayEnd - dayStart;
  return { left: ((start - dayStart) / span) * 100, width: ((end - start) / span) * 100, start, end };
}

/**
 * One lane per day showing published availability (teal), booked time
 * (hatched) and, optionally, the slot being proposed. Each lane also lists its
 * windows as text so the information does not depend on colour alone.
 */
export function VenueTimeline({ availability, busy, proposed = null, maxDays = 10 }: VenueTimelineProps) {
  const days = new Map<number, number>();
  for (const window of availability) {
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
          <span className="h-3 w-5 rounded-sm border border-marigold bg-marigold-soft" /> Open
        </li>
        <li className="flex items-center gap-1.5">
          <span className="hatched h-3 w-5 rounded-sm border border-line" /> Booked
        </li>
        {proposed ? (
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-sm bg-accent" /> Your selection
          </li>
        ) : null}
      </ul>
      {visible.map(([dayStart, dayEnd]) => {
        const windows = availability
          .map((window) => clip(window.startsAt, window.endsAt, dayStart, dayEnd))
          .filter((segment) => segment !== null);
        const taken = busy.map((block) => clip(block.startsAt, block.endsAt, dayStart, dayEnd)).filter((segment) => segment !== null);
        const pick = proposed ? clip(proposed.startsAt, proposed.endsAt, dayStart, dayEnd) : null;
        const summary = windows.map((w) => `${timeLabel.format(w.start)} to ${timeLabel.format(w.end)}`).join(", ");
        return (
          <div key={dayStart} className="grid gap-1 sm:grid-cols-[8rem_1fr] sm:items-center sm:gap-3">
            <div className="text-sm font-medium text-ink">{dayLabel.format(dayStart)}</div>
            <div>
              <div
                role="img"
                aria-label={`${dayLabel.format(dayStart)}: available ${summary}`}
                className="relative h-7 overflow-hidden rounded-sm border border-line bg-canvas"
              >
                {windows.map((w) => (
                  <span key={`a${w.start}`} className="absolute inset-y-0 bg-marigold-soft" style={{ left: `${w.left}%`, width: `${w.width}%` }} />
                ))}
                {taken.map((t) => (
                  <span key={`b${t.start}`} className="hatched absolute inset-y-0" style={{ left: `${t.left}%`, width: `${t.width}%` }} />
                ))}
                {pick ? <span className="absolute inset-y-0.5 rounded-sm bg-accent" style={{ left: `${pick.left}%`, width: `${pick.width}%` }} /> : null}
              </div>
              <div className="mt-0.5 flex justify-between text-[11px] text-muted" aria-hidden>
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>24:00</span>
              </div>
              <p className="sr-only">Available {summary}</p>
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
