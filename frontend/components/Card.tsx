import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`card-surface rounded-xl p-5 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-[1.375rem] leading-snug font-bold tracking-tight text-ink sm:text-2xl">{children}</h2>
      {action}
    </div>
  );
}
