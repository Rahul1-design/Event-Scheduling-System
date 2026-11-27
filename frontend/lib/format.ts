const dateTime = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

export function formatDateTime(value: string | null | undefined): string {
  return value ? dateTime.format(new Date(value)) : "Not scheduled";
}

export function formatRange(start: string | null, end: string | null): string {
  if (!start || !end) return "Not scheduled";
  return `${dateTime.format(new Date(start))} to ${time.format(new Date(end))}`;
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
