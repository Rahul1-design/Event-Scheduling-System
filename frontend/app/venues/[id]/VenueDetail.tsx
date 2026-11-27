"use client";

import { FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/fields";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { VenueForm } from "@/components/VenueForm";
import { VenueTimeline } from "@/components/VenueTimeline";
import { useAuth } from "@/lib/auth";
import { formatRange, localInputToIso } from "@/lib/format";
import type { BusyBlock, Availability, Venue } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

function AvailabilityManager({ venueId, windows, onChange }: { venueId: string; windows: Availability[]; onChange: () => void }) {
  const { request } = useAuth();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const add = useAction();
  const remove = useAction();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await add.run(() =>
      request(`/venues/${venueId}/availability`, { method: "POST", body: { startsAt: localInputToIso(start), endsAt: localInputToIso(end) } }),
    );
    if (ok) {
      setStart("");
      setEnd("");
      onChange();
    }
  }

  return (
    <Card>
      <SectionTitle>Publish availability</SectionTitle>
      <p className="mb-4 text-sm text-muted">Organizers can only book time inside these windows. Windows cannot overlap each other.</p>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextField label="From" name="from" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />
        <TextField label="Until" name="until" type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} />
        <Button type="submit" pending={add.pending}>
          Add window
        </Button>
      </form>
      {add.error ? <div className="mt-3"><ErrorState message={add.error} /></div> : null}
      {remove.error ? <div className="mt-3"><ErrorState message={remove.error} /></div> : null}
      {windows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No windows yet. Add one above so this venue can be scheduled.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {windows.map((window) => (
            <li key={window.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>{formatRange(window.startsAt, window.endsAt)}</span>
              <Button
                variant="danger"
                size="sm"
                disabled={remove.pending}
                onClick={() => void remove.run(() => request(`/venues/${venueId}/availability/${window.id}`, { method: "DELETE" })).then((ok) => ok && onChange())}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function VenueContent({ id }: { id: string }) {
  const { user, request } = useAuth();
  const router = useRouter();
  const venueQuery = useQuery<{ venue: Venue }>(`/venues/${id}`);
  const scheduleQuery = useQuery<{ availability: Availability[]; busy: BusyBlock[] }>(`/venues/${id}/schedule`);
  const [editing, setEditing] = useState(false);
  const status = useAction();

  function reloadAll() {
    venueQuery.reload();
    scheduleQuery.reload();
  }

  return (
    <Query query={venueQuery}>
      {({ venue }) => {
        const owner = user?.role === "VENUE_MANAGER" && venue.managerId === user.id;
        return (
          <div className="flex flex-col gap-6">
            <PageHeader
              title={venue.name}
              description={`${venue.address}, ${venue.city} - ${venue.capacity.toLocaleString()} seats${venue.manager ? ` - managed by ${venue.manager.name}` : ""}`}
              actions={
                owner ? (
                  <>
                    <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
                      {editing ? "Close editor" : "Edit venue"}
                    </Button>
                    <Button
                      variant="secondary"
                      pending={status.pending}
                      onClick={() => void status.run(() => request(`/venues/${id}`, { method: "PATCH", body: { isActive: !venue.isActive } })).then((ok) => ok && reloadAll())}
                    >
                      {venue.isActive ? "Deactivate" : "Activate"}
                    </Button>
                    <Button
                      variant="danger"
                      disabled={status.pending}
                      onClick={() => {
                        if (!window.confirm("Delete this venue? This cannot be undone.")) return;
                        void status.run(() => request(`/venues/${id}`, { method: "DELETE" })).then((ok) => ok && router.push("/venues"));
                      }}
                    >
                      Delete
                    </Button>
                  </>
                ) : undefined
              }
            />
            {!venue.isActive ? <StatusBadge status="INACTIVE" label="This venue is inactive and hidden from organizers" /> : null}
            {status.error ? <ErrorState message={status.error} /> : null}
            {venue.description ? <p className="max-w-2xl text-sm leading-6 text-ink">{venue.description}</p> : null}
            {owner && editing ? (
              <Card>
                <SectionTitle>Edit venue</SectionTitle>
                <VenueForm
                  initial={venue}
                  submitLabel="Save changes"
                  onCancel={() => setEditing(false)}
                  onSubmit={async (values) => {
                    await request(`/venues/${id}`, { method: "PATCH", body: values });
                    setEditing(false);
                    reloadAll();
                  }}
                />
              </Card>
            ) : null}
            <Card>
              <SectionTitle>Availability</SectionTitle>
              <Query query={scheduleQuery}>{(schedule) => <VenueTimeline availability={schedule.availability} busy={schedule.busy} />}</Query>
            </Card>
            {owner ? <AvailabilityManager venueId={id} windows={venue.availability ?? []} onChange={reloadAll} /> : null}
          </div>
        );
      }}
    </Query>
  );
}

export function VenueDetail() {
  const params = useParams<{ id: string }>();
  return (
    <Protected>
      <VenueContent id={params.id} />
    </Protected>
  );
}
