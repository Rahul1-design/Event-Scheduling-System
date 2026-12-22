import Image from "next/image";
import Link from "next/link";
import { CopyrightYear } from "@/components/CopyrightYear";
import { DaySheet } from "@/components/DaySheet";
import { HomeActions } from "@/components/HomeActions";
import { Icon, type IconName } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";

const roles: Array<{
  name: string;
  icon: IconName;
  text: string;
  points: string[];
}> = [
  {
    name: "Venue manager",
    icon: "building",
    text: "Publish the hours your venue is open, approve requests, and check tickets at the door.",
    points: ["Publish availability windows", "Approve or reject requests", "Scan and verify at entry"],
  },
  {
    name: "Event organizer",
    icon: "calendar-days",
    text: "Describe the event once, then pick a slot manually or let the scheduler search every venue.",
    points: ["Create and manage events", "Find conflict-free slots", "Track bookings and revenue"],
  },
  {
    name: "Attendee",
    icon: "ticket",
    text: "Request seats, pay once confirmed, and keep signed e-tickets ready for the entrance.",
    points: ["Discover upcoming events", "Priority booking queue", "Secure e-tickets"],
  },
];

const steps = [
  { number: "01", title: "Publish availability", text: "Venue managers add the exact windows when their space can host an event." },
  { number: "02", title: "Schedule without clashes", text: "Organizers request a slot and the scheduler rejects any overlap automatically." },
  { number: "03", title: "Book and check in", text: "Attendees reserve seats, pay when confirmed, and venues verify every ticket." },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-20 pb-6 sm:gap-24">
      <section className="relative isolate grid items-center gap-12 pt-2 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:pt-8">
        <div aria-hidden className="app-grid-bg absolute -inset-x-6 -top-10 -z-10 h-[34rem] opacity-70" />
        <div className="flex flex-col gap-6">
          <p className="text-sm font-semibold tracking-[0.12em] text-accent-strong uppercase">
            Venue availability, bookings, and tickets
          </p>
          <h1 className="font-display text-5xl leading-[0.98] font-bold tracking-tight text-ink sm:text-6xl lg:text-7xl">
            Schedule events without double-booking a venue
          </h1>
          <p className="max-w-xl text-lg leading-8 text-muted">
            Venues publish when they are free. Organizers request a slot and the system turns down any clash. Attendees book seats and receive tickets the venue can verify.
          </p>
          <HomeActions />
        </div>

        <div className="relative">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-[var(--app-shadow)]">
            <div className="relative overflow-hidden rounded-xl">
              <Image
                src="/event_scheduling.jpg"
                alt="An organized event venue prepared for a live gathering"
                width={1200}
                height={700}
                priority
                className="h-auto w-full object-cover"
              />
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-line bg-surface p-4 text-ink sm:inset-x-5 sm:bottom-5">
                <div>
                  <p className="text-xs font-semibold tracking-[0.14em] text-accent-strong uppercase">Next up</p>
                  <p className="mt-0.5 font-display text-xl font-bold">Grand Hall · Saturday</p>
                  <p className="text-sm text-muted">Doors open 09:30 · 240 seats</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/30 bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">
                  <Icon name="check" className="h-3.5 w-3.5" />
                  No clashes
                </span>
              </div>
            </div>
          </div>
          <div className="animate-float absolute -top-4 -right-2 hidden items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold text-ink shadow-[var(--app-shadow)] sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ok-soft text-ok">
              <Icon name="shield" className="h-4 w-4" />
            </span>
            Request approved
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.16em] text-accent-strong uppercase">One workspace, every role</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Built for the people who make events happen
          </h2>
          <p className="mt-3 text-muted">
            Focused tools for venue teams, event organizers, and attendees — all connected by one reliable schedule.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {roles.map((role) => (
            <article key={role.name} className="card-surface lift group flex flex-col rounded-2xl p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-strong transition-transform duration-300 group-hover:scale-105">
                <Icon name={role.icon} className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-display text-2xl font-bold tracking-tight text-ink">{role.name}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{role.text}</p>
              <ul className="mt-5 flex flex-col gap-2 border-t border-line pt-4 text-sm text-body">
                {role.points.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <Icon name="check" className="h-4 w-4 shrink-0 text-ok" />
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-8 rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8 lg:grid-cols-[0.84fr_1.16fr] lg:items-center">
        <div className="flex flex-col items-start gap-4">
          <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent-strong uppercase">
            <Icon name="sliders" className="h-3.5 w-3.5" />
            Live scheduling rule
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Try the conflict check for yourself
          </h2>
          <p className="text-muted">
            Pick a start time and duration on the timeline. Back-to-back slots are allowed; overlaps and hours outside opening time are rejected before a request ever reaches the venue.
          </p>
          <LinkButton href="/events" variant="secondary" className="mt-1 gap-2">
            Explore events
            <Icon name="arrow-right" className="h-4 w-4" />
          </LinkButton>
        </div>
        <DaySheet />
      </section>

      <section>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.16em] text-accent-strong uppercase">How it works</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">From open hours to checked-in guests</h2>
        </div>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.number} className="relative rounded-2xl border border-line bg-surface/70 p-6">
              <span className="font-display text-4xl font-bold text-accent/60">{step.number}</span>
              <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-ink">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-line bg-surface px-6 py-12 sm:px-10 sm:py-14">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Planning an event?
            </h2>
            <p className="mt-3 text-[1.0625rem] leading-7 text-muted">
              Find a venue, check availability, and book the right space for your event.
            </p>
          </div>
          <HomeActions />
        </div>
      </section>

      <footer className="border-t border-line pt-10">
        <div className="grid gap-8 pb-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-ink">
              <span className="mark" aria-hidden />
              Aangan
            </Link>
            <p className="mt-3 text-sm leading-6 text-muted">
              One connected workspace for venue availability, conflict-free event scheduling, bookings, and ticket verification.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">Explore</h3>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-muted">
              <li><Link href="/events" className="transition-colors hover:text-accent-strong">Browse events</Link></li>
              <li><Link href="/venues" className="transition-colors hover:text-accent-strong">Find venues</Link></li>
              <li><Link href="/verify" className="transition-colors hover:text-accent-strong">Verify tickets</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">Workspace</h3>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-muted">
              <li><Link href="/dashboard" className="transition-colors hover:text-accent-strong">Dashboard</Link></li>
              <li><Link href="/bookings" className="transition-colors hover:text-accent-strong">My bookings</Link></li>
              <li><Link href="/tickets" className="transition-colors hover:text-accent-strong">My tickets</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">Account</h3>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-muted">
              <li><Link href="/login" className="transition-colors hover:text-accent-strong">Sign in</Link></li>
              <li><Link href="/register" className="transition-colors hover:text-accent-strong">Create account</Link></li>
              <li><Link href="/account" className="transition-colors hover:text-accent-strong">Account settings</Link></li>
            </ul>
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-line py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© <CopyrightYear /> Aangan. All rights reserved.</p>
          <p>Conflict-free scheduling · Signed e-tickets · Role-based access</p>
        </div>
      </footer>
    </div>
  );
}
