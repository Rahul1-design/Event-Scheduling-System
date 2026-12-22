import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
};

export function PageHeader({ title, description, actions, eyebrow }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-2">
        {eyebrow ? (
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-accent-strong">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-[2rem] leading-[1.15] font-bold tracking-tight text-ink sm:text-[2.5rem]">{title}</h1>
        {description ? <p className="max-w-2xl text-[1.0625rem] leading-7 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
