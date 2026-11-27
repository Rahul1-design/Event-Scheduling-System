import { HomeActions } from "@/components/HomeActions";
import { PageHeader } from "@/components/PageHeader";

const roles = [
  { name: "Venue manager", text: "Publishes when each venue can be booked, approves scheduling requests, and checks tickets at the door." },
  { name: "Event organizer", text: "Creates events and gets a conflict-free venue and time, chosen by hand or found automatically." },
  { name: "Attendee", text: "Requests seats, pays in the simulated flow, and holds signed e-tickets." },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Event Scheduling System"
        description="Venues publish their open time. Organizers get clash-free schedules. Attendees book seats in a fair priority order."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {roles.map((role) => (
          <section key={role.name} className="rounded-lg border border-line bg-surface p-4">
            <h2 className="font-medium text-ink">{role.name}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{role.text}</p>
          </section>
        ))}
      </div>
      <HomeActions />
    </div>
  );
}
