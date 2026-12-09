import { HomeActions } from "@/components/HomeActions";
import Image from "next/image";

const roles = [
  {
    name: "Venue manager",
    text: "Add your venues and publish the hours each one is open. Approve or reject requests, and check tickets at the door.",
  },
  {
    name: "Event organizer",
    text: "Describe the event once. Pick a venue and time yourself, or let the scheduler search every venue for a slot that fits.",
  },
  {
    name: "Attendee",
    text: "Request seats. VIP requests are served first, then the earliest ones. Pay once you are confirmed and keep your tickets here.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-14">
      <div className="grid  grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="flex flex-col gap-6">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#3d6fb8]">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
            Winter season scheduling
          </p>
          <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight text-ink sm:text-6xl">
            Schedule events without double-booking a venue
          </h1>
          <p className="max-w-md text-lg leading-8 text-muted">
            Venues publish when they are free. Organizers ask for a slot and the
            system turns down any clash. Attendees book seats and get tickets
            the venue can check.
          </p>
          <HomeActions />
        </div>
        <Image
          src={`/event_scheduling.jpg`}
          alt="Event_Scheduling"
          width={1200}
          height={700}
          priority
          className=" shadow-lg"
        />
      </div>

      <section aria-label="Who uses it" className="grid gap-8 sm:grid-cols-3">
        {roles.map((role) => (
          <div key={role.name} className="border-t-[3px] border-accent pt-3">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
              {role.name}
            </h2>
            <p className="mt-2 max-w-sm text-muted">{role.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
