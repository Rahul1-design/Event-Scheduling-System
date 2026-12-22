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
    <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--app-shadow)] lg:grid-cols-[0.92fr_1.08fr]">
      <aside className="flex flex-col justify-between bg-nav p-10 text-nav-text lg:flex">
        <div className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
          <span className="mark" aria-hidden />
          Aangan
        </div>

        <div className="flex flex-col gap-7 py-10">
          <div>
            <p className="font-display text-[2.5rem] leading-[1.08] font-bold">
              Plan the day.
              <br />
              <span className="text-frost">Fill the hall.</span>
            </p>
            <p className="mt-4 max-w-xs text-base leading-7 text-nav-muted">
              One calm workspace for venue teams, organizers, and attendees.
            </p>
          </div>
          <ul className="flex flex-col gap-3.5 text-base leading-6 text-nav-text/85">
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

        <div className="flex items-center gap-2 text-sm text-nav-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
          Conflict-free scheduling, built in
        </div>
      </aside>

      <section className="flex flex-col gap-6 p-6 sm:p-10">
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-[2rem] leading-[1.15] font-bold tracking-tight text-ink sm:text-[2.5rem]">{title}</h1>
          <p className="text-[1.0625rem] leading-7 text-muted">{description}</p>
        </header>
        {children}
        {footer ? <div className="border-t border-line pt-5 text-base text-body">{footer}</div> : null}
      </section>
    </div>
  );
}
