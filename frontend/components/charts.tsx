"use client";

import { useState } from "react";

export type ChartTone = "brand" | "accent" | "ok" | "caution" | "danger" | "neutral" | "gold";

export type ChartDatum = {
  label: string;
  value: number;
  tone?: ChartTone;
};

const toneColor: Record<ChartTone, string> = {
  brand: "var(--app-primary)",
  accent: "var(--app-accent)",
  ok: "var(--app-ok)",
  caution: "var(--app-caution)",
  danger: "var(--app-danger)",
  neutral: "var(--app-muted)",
  gold: "var(--app-gold)",
};

const toneSoft: Record<ChartTone, string> = {
  brand: "bg-accent-soft text-accent-strong",
  accent: "bg-accent-soft text-accent-strong",
  ok: "bg-ok-soft text-ok",
  caution: "bg-caution-soft text-caution",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-canvas text-muted",
  gold: "bg-gold/15 text-gold",
};

const dotStyle: Record<ChartTone, string> = {
  brand: "bg-primary",
  accent: "bg-accent",
  ok: "bg-ok",
  caution: "bg-caution",
  danger: "bg-danger",
  neutral: "bg-muted",
  gold: "bg-gold",
};

function defaultFormat(value: number) {
  return value.toLocaleString("en-IN");
}

export function DonutChart({
  data,
  title,
  centerLabel = "Total",
  formatValue = defaultFormat,
}: {
  data: ChartDatum[];
  title?: string;
  centerLabel?: string;
  formatValue?: (value: number) => string;
}) {
  const [active, setActive] = useState<number | null>(null);

  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">No data to chart yet.</p>;
  }

  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const top = data.filter((item) => item.value > 0);
  const activeItem = active !== null ? data[active] : null;
  const displayValue = activeItem ? activeItem.value : total;
  const displayLabel = activeItem ? activeItem.label : centerLabel;
  const summary = data.map((item) => `${item.label}: ${formatValue(item.value)}`).join(", ");

  let accumulated = 0;
  const segments = top.map((item) => {
    const index = data.indexOf(item);
    const fraction = total > 0 ? item.value / total : 0;
    const segment = {
      item,
      index,
      fraction,
      dash: fraction * circumference,
      offset: -accumulated * circumference,
    };
    accumulated += fraction;
    return segment;
  });

  const centerNumber = formatValue(displayValue);
  const centerSize = centerNumber.length > 10 ? "text-base" : centerNumber.length > 7 ? "text-lg" : "text-2xl";

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-7">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 120 120" role="img" aria-label={title ? `${title}: ${summary}` : summary} className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--app-line)" strokeWidth="14" />
          {total === 0 ? null : segments.map(({ item, index, dash, offset }) => (
            <circle
              key={`${item.label}-${index}`}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={toneColor[item.tone ?? "brand"]}
              strokeWidth={active === index ? 16 : 14}
              strokeDasharray={`${Math.max(dash - 2, 0)} ${circumference}`}
              strokeDashoffset={offset}
              strokeLinecap={segments.length === 1 ? "butt" : "round"}
              className="cursor-pointer transition-all duration-300"
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className={`font-display font-bold tracking-tight text-ink ${centerSize}`}>{centerNumber}</span>
          <span className="mt-0.5 max-w-full truncate text-[0.7rem] text-muted">{displayLabel}</span>
        </div>
      </div>
      <ul className="flex w-full flex-col gap-2.5">
        {data.map((item, index) => (
          <li
            key={`${item.label}-${index}`}
            onMouseEnter={() => setActive(index)}
            onMouseLeave={() => setActive(null)}
            className={`flex cursor-default items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
              active === index ? "bg-canvas" : ""
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotStyle[item.tone ?? "brand"]}`} aria-hidden />
              <span className="truncate text-body">{item.label}</span>
            </span>
            <span className="shrink-0 font-semibold text-ink">{formatValue(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarChart({
  data,
  formatValue = defaultFormat,
  height = 190,
}: {
  data: ChartDatum[];
  formatValue?: (value: number) => string;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);

  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">No data to chart yet.</p>;
  }

  const max = Math.max(1, ...data.map((item) => item.value));
  const activeItem = active !== null ? data[active] : null;

  return (
    <div>
      <div className="mb-3 flex h-6 items-center justify-between text-xs text-muted">
        <span>{activeItem ? activeItem.label : "Hover or focus a bar for details"}</span>
        <span className="font-semibold text-ink">{activeItem ? formatValue(activeItem.value) : ""}</span>
      </div>
      <div className="relative" style={{ height }}>
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
          {[1, 0.75, 0.5, 0.25, 0].map((line) => (
            <span key={line} className="block border-t border-dashed border-line/70" />
          ))}
        </div>
        <div className="relative flex h-full items-end gap-2 sm:gap-3">
          {data.map((item, index) => {
            const pct = item.value <= 0 ? 0 : Math.max(4, (item.value / max) * 100);
            const tone = item.tone ?? "brand";
            return (
              <div
                key={`${item.label}-${index}`}
                tabIndex={0}
                role="img"
                aria-label={`${item.label}: ${formatValue(item.value)}`}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2 outline-none"
              >
                <div className="relative flex w-full flex-1 items-end justify-center">
                  <div
                    className={`relative w-full max-w-[3.25rem] rounded-t-lg transition-all duration-500 ${
                      active === index ? "opacity-100" : "opacity-85 group-hover:opacity-100"
                    }`}
                    style={{
                      height: `${pct}%`,
                      backgroundColor: toneColor[tone],
                      boxShadow: active === index ? `0 0 0 3px color-mix(in srgb, ${toneColor[tone]} 22%, transparent)` : undefined,
                    }}
                  >
                    <span className="sr-only">{formatValue(item.value)}</span>
                  </div>
                  <span
                    className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-elevated px-2 py-1 text-xs font-semibold whitespace-nowrap text-ink shadow-lg transition-all duration-200 ${
                      active === index ? "-top-1 opacity-100" : "top-1 opacity-0"
                    }`}
                  >
                    {formatValue(item.value)}
                  </span>
                </div>
                <span
                  className={`block w-full truncate text-center text-[0.7rem] transition-colors ${
                    active === index ? "font-semibold text-ink" : "text-muted"
                  }`}
                  title={item.label}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ChartLegend({ data }: { data: ChartDatum[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {data.map((item, index) => (
        <li key={`${item.label}-${index}`} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${toneSoft[item.tone ?? "brand"]}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${dotStyle[item.tone ?? "brand"]}`} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
