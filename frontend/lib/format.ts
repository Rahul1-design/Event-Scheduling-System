const dateTime = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const dayShort = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

export function formatDateTime(value: string | null | undefined): string {
  return value ? dateTime.format(new Date(value)) : "Not scheduled";
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return "";
  return time.format(typeof value === "string" ? new Date(value) : value);
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatRange(start: string | null, end: string | null): string {
  if (!start || !end) return "Not scheduled";
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (sameLocalDay(startDate, endDate)) return `${dateTime.format(startDate)} to ${time.format(endDate)}`;
  return `${dateTime.format(startDate)} to ${dateTime.format(endDate)}`;
}

export function formatDayKey(value: string): string {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : dayShort.format(date);
}

/** Compact date + time range for one scheduled session or continuous span. */
export function formatScheduleEntry(start: string | Date, end: string | Date): string {
  const startDate = typeof start === "string" ? new Date(start) : start;
  const endDate = typeof end === "string" ? new Date(end) : end;
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return "Invalid time";
  if (sameLocalDay(startDate, endDate)) {
    return `${dayMonth.format(startDate)}, ${time.format(startDate)} – ${time.format(endDate)}`;
  }
  return `${dayMonth.format(startDate)}, ${time.format(startDate)} – ${dayMonth.format(endDate)}, ${time.format(endDate)}`;
}

export function formatMoney(value: string | number): string {
  const amount = Number(value);
  return amount === 0 ? "Free" : `Rs ${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Converts a datetime-local input value to an ISO string with offset. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

/** Converts an ISO string to a datetime-local input value in the browser's timezone. */
export function isoToLocalInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
