"use client";

import { useState } from "react";
import { Icon } from "./Icon";

/**
 * A small working model of the scheduler's core rule, for the home page.
 * Same idea as the backend: time ranges are half-open [start, end), so a slot
 * that starts exactly when another ends is allowed.
 */
const OPEN = 8;
const CLOSE = 20;
const HOURS = Array.from({ length: CLOSE - OPEN }, (_, i) => OPEN + i);
const BOOKED = [
  { start: 10, end: 12 },
  { start: 15, end: 18 },
];
const LENGTHS = [1, 2, 3];

const pad = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

type Verdict = { kind: "free" | "clash" | "closed"; message: string };

function judge(start: number, length: number): Verdict {
  const end = start + length;
  if (end > CLOSE) {
    return { kind: "closed", message: `This would end at ${pad(end)}, but the venue is only open until ${pad(CLOSE)}. The request is rejected.` };
  }
  const clash = BOOKED.find((b) => start < b.end && b.start < end);
  if (clash) {
    return { kind: "clash", message: `${pad(start)} to ${pad(end)} overlaps the booking from ${pad(clash.start)} to ${pad(clash.end)}. The request is rejected.` };
  }
  const touching = BOOKED.find((b) => b.end === start || b.start === end);
  return {
    kind: "free",
    message: touching
      ? `${pad(start)} to ${pad(end)} is free. It meets the ${pad(touching.start)} to ${pad(touching.end)} booking at the edge, which is allowed. The request goes to the venue manager.`
      : `${pad(start)} to ${pad(end)} is free. The request goes to the venue manager.`,
  };
}

const verdictStyle: Record<Verdict["kind"], string> = {
  free: "border-primary bg-accent text-primary-contrast",
  clash: "border-danger bg-danger text-white",
  closed: "border-danger bg-danger text-white",
};

export function DaySheet() {
  const [start, setStart] = useState(11);
  const [length, setLength] = useState(2);
  const verdict = judge(start, length);
  const span = CLOSE - OPEN;
  const shownEnd = Math.min(start + length, CLOSE);

  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-lg sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-ink">
          <Icon name="building" className="h-5 w-5 text-accent-strong" />
          Grand Hall, Saturday
        </h2>
        <p className="text-sm text-muted">Open {pad(OPEN)} to {pad(CLOSE)}</p>
      </div>
      <p className="mt-1 text-sm text-muted">Pick when your event starts and how long it runs.</p>

      <div className="mt-4 overflow-x-auto pb-1">
        <div className="min-w-[30rem]">
          <div className="relative">
            <div className="grid grid-cols-12 overflow-hidden rounded-lg border border-line bg-accent-soft">
              {HOURS.map((hour) => {
                const booked = BOOKED.some((b) => hour >= b.start && hour < b.end);
                return (
                  <button
                    key={hour}
                    type="button"
                    onClick={() => setStart(hour)}
                    aria-pressed={start === hour}
                    aria-label={`Start at ${pad(hour)}${booked ? ", during an existing booking" : ""}`}
                    className="relative h-20 cursor-pointer border-l border-line/70 transition-colors first:border-l-0 hover:bg-accent/30"
                  >
                    {booked ? <span className="hatched absolute inset-0" aria-hidden /> : null}
                  </button>
                );
              })}
            </div>
            <div
              className={`pointer-events-none absolute inset-y-1.5 flex items-center justify-center rounded-md border-2 text-sm font-semibold shadow-sm transition-all duration-300 ${verdictStyle[verdict.kind]}`}
              style={{
                left: `calc(${((start - OPEN) / span) * 100}% + 2px)`,
                width: `calc(${((shownEnd - start) / span) * 100}% - 4px)`,
                opacity: 0.94,
              }}
              aria-hidden
            >
              {pad(start).slice(0, 2)} to {pad(shownEnd).slice(0, 2)}
            </div>
          </div>
          <div className="mt-1 grid grid-cols-6 text-xs text-muted" aria-hidden>
            {HOURS.filter((_, i) => i % 2 === 0).map((hour) => (
              <span key={hour}>{pad(hour)}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <div role="group" aria-label="Event length" className="flex items-center gap-1.5">
          <span className="mr-1 text-sm text-muted">Length</span>
          {LENGTHS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLength(l)}
              aria-pressed={length === l}
              className={`h-9 min-w-12 cursor-pointer rounded-lg border px-3 text-sm font-semibold transition-colors ${
                length === l
                  ? "border-primary bg-primary text-primary-contrast shadow-sm"
                  : "border-line bg-surface text-ink hover:bg-canvas"
              }`}
            >
              {l} h
            </button>
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
          <li className="flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm border border-accent bg-accent-soft" /> Open</li>
          <li className="flex items-center gap-1.5"><span className="hatched h-3 w-5 rounded-sm border border-line" /> Booked</li>
        </ul>
      </div>

      <p
        role="status"
        className={`mt-4 flex items-start gap-2 border-l-4 py-1 pl-3 text-[0.95rem] ${
          verdict.kind === "free" ? "border-ok text-body" : "border-danger text-body"
        }`}
      >
        <Icon
          name={verdict.kind === "free" ? "check-circle" : "alert-circle"}
          className={`mt-1 h-4 w-4 shrink-0 ${verdict.kind === "free" ? "text-ok" : "text-danger"}`}
        />
        {verdict.message}
      </p>
    </div>
  );
}
