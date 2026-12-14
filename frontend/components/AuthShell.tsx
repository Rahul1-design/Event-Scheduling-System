import type { ReactNode } from "react";

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

const points = [
  "Venues publish the hours they are open",
  "A request that clashes is turned down automatically",
  "Tickets carry a signed code the venue can check",
];

export function AuthShell({
  title,
  description,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="glass mx-auto grid w-full max-w-4xl overflow-hidden rounded-2xl lg:grid-cols-[5fr_6fr]">
      <aside className="hidden flex-col justify-center bg-nav p-10 text-white lg:flex">
        <div className="flex flex-col gap-6">
          <p className="font-display text-4xl font-bold leading-[1.05]">
            Plan the day.
            <br />
            <span className="text-gold">Fill the hall.</span>
          </p>
          <ul className="flex flex-col gap-3 text-[0.95rem] text-white/80">
            {points.map((point) => (
              <li key={point} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold"
                />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="flex flex-col gap-6 p-6 sm:p-10">
        <header className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="text-muted">{description}</p>
        </header>
        {children}
        {footer ? (
          <div className="border-t border-line pt-5 text-sm text-body">
            {footer}
          </div>
        ) : null}
      </section>
    </div>
  );
}
