import type { ReactNode } from "react";
import { Icon } from "./Icon";

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

const points = [
  { icon: "building" as const, text: "Venues publish the hours they are open" },
  { icon: "calendar-days" as const, text: "A request that clashes is turned down automatically" },
  { icon: "shield" as const, text: "Tickets carry a signed code the venue can check" },
];

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl lg:grid-cols-[0.92fr_1.08fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-nav p-10 text-nav-text lg:flex">
        <div aria-hidden className="app-grid-bg absolute inset-0 opacity-20" />
        <div aria-hidden className="absolute -top-20 -right-20 h-60 w-60 rounded-full bg-accent/25 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-gold/15 blur-3xl" />

        <div className="relative flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
          <span className="mark" aria-hidden />
          Event Scheduling
        </div>

        <div className="relative flex flex-col gap-7 py-10">
          <div>
            <p className="font-display text-4xl leading-[1.05] font-bold">
              Plan the day.
              <br />
              <span className="text-gold">Fill the hall.</span>
            </p>
            <p className="mt-4 max-w-xs text-sm leading-6 text-nav-muted">
              One calm workspace for venue teams, organizers, and attendees.
            </p>
          </div>
          <ul className="flex flex-col gap-3.5 text-[0.95rem] text-nav-text/85">
            {points.map((point) => (
              <li key={point.text} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-frost">
                  <Icon name={point.icon} className="h-4 w-4" />
                </span>
                {point.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-nav-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
          Conflict-free scheduling, built in
        </div>
      </aside>

      <section className="flex flex-col gap-6 p-6 sm:p-10">
        <header className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
          <p className="text-muted">{description}</p>
        </header>
        {children}
        {footer ? <div className="border-t border-line pt-5 text-sm text-body">{footer}</div> : null}
      </section>
    </div>
  );
}
