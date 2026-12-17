"use client";

import { FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/fields";
import { ConfirmDialog } from "@/components/Modal";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { VenueForm } from "@/components/VenueForm";
import { VenueTimeline } from "@/components/VenueTimeline";
import { useAuth } from "@/lib/auth";
import { formatRange, localInputToIso } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { Availability, BusyBlock, Venue } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

function AvailabilityManager({ venueId, windows, onChange }: { venueId: string; windows: Availability[]; onChange: () => void }) {
  const { request } = useAuth();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [removing, setRemoving] = useState<Availability | null>(null);
  const add = useAction();
  const remove = useAction();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await add.run(
      () => request(`/venues/${venueId}/availability`, { method: "POST", body: { startsAt: localInputToIso(start), endsAt: localInputToIso(end) } }),
      "Could not publish the availability window",
      "Availability window published.",
    );
    if (ok) {
      setStart("");
      setEnd("");
      onChange();
    }
  }

  function confirmRemove() {
    if (!removing) return;
    void remove
      .run(() => request(`/venues/${venueId}/availability/${removing.id}`, { method: "DELETE" }), "Could not remove the window", "Availability window removed.")
      .then((ok) => {
        if (ok) {
          setRemoving(null);
          onChange();
        }
      });
  }

  return (
    <>
      <Card>
        <SectionTitle>Publish availability</SectionTitle>
        <p className="mb-4 text-sm leading-6 text-muted">Organizers can only book time inside these windows. Windows cannot overlap each other.</p>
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
          <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-4 text-sm text-muted">No windows yet. Add one above so this venue can be scheduled.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {windows.map((window) => (
              <li key={window.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
                  {formatRange(window.startsAt, window.endsAt)}
                </span>
                <Button variant="danger" size="sm" disabled={remove.pending} onClick={() => setRemoving(window)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={removing !== null}
        onClose={() => {
          if (!remove.pending) setRemoving(null);
        }}
        title="Remove this availability window?"
        message={removing ? `${formatRange(removing.startsAt, removing.endsAt)} will no longer be bookable by organizers.` : ""}
        confirmLabel="Remove window"
        variant="danger"
        pending={remove.pending}
        onConfirm={confirmRemove}
      />
    </>
  );
}

function VenueContent({ id }: { id: string }) {
  const { user, request } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const venueQuery = useQuery<{ venue: Venue }>(`/venues/${id}`);
  const scheduleQuery = useQuery<{ availability: Availability[]; busy: BusyBlock[] }>(`/venues/${id}/schedule`);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const status = useAction();
  const toggleStatus = useAction();

  function reloadAll() {
    venueQuery.reload();
    scheduleQuery.reload();
  }

  function toggleActive(isActive: boolean) {
    void toggleStatus
      .run(
        () => request(`/venues/${id}`, { method: "PATCH", body: { isActive: !isActive } }),
        "Could not update venue status",
        isActive ? "Venue deactivated." : "Venue activated.",
      )
      .then((ok) => ok && reloadAll());
  }

  function confirmDelete() {
    void status
      .run(() => request(`/venues/${id}`, { method: "DELETE" }), "Could not delete this venue", "Venue deleted.")
      .then((ok) => {
        if (ok) {
          setDeleteOpen(false);
          router.push("/venues");
        }
      });
  }

  return (
    <Query query={venueQuery}>
      {({ venue }) => {
        const owner = user?.role === "VENUE_MANAGER" && venue.managerId === user.id;
        return (
          <div className="flex flex-col gap-6">
            <PageHeader
              title={venue.name}
              description={`${venue.address}, ${venue.city} · ${venue.capacity.toLocaleString()} seats${venue.manager ? ` · managed by ${venue.manager.name}` : ""}`}
              actions={
                owner ? (
                  <>
                    <Button variant="secondary" onClick={() => setEditing((value) => !value)}>
                      {editing ? "Close editor" : "Edit venue"}
                    </Button>
                    <Button variant="secondary" pending={toggleStatus.pending} onClick={() => toggleActive(venue.isActive)}>
                      {venue.isActive ? "Deactivate" : "Activate"}
                    </Button>
                    <Button variant="danger" disabled={status.pending} onClick={() => setDeleteOpen(true)}>
                      Delete
                    </Button>
                  </>
                ) : undefined
              }
            />
            {!venue.isActive ? <div className="w-fit"><StatusBadge status="INACTIVE" label="This venue is inactive and hidden from organizers" /></div> : null}
            {status.error ? <ErrorState message={status.error} /> : null}
            {toggleStatus.error ? <ErrorState message={toggleStatus.error} /> : null}
            {venue.description ? <p className="max-w-2xl text-sm leading-6 text-body">{venue.description}</p> : null}
            {owner && editing ? (
              <Card>
                <SectionTitle>Edit venue</SectionTitle>
                <VenueForm
                  initial={venue}
                  submitLabel="Save changes"
                  onCancel={() => setEditing(false)}
                  onSubmit={async (values) => {
                    await request(`/venues/${id}`, { method: "PATCH", body: values });
                    toast("Venue details updated.", "success");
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

            <ConfirmDialog
              open={deleteOpen}
              onClose={() => {
                if (!status.pending) setDeleteOpen(false);
              }}
              title="Delete this venue?"
              message="This cannot be undone. Venues with existing events cannot be deleted — deactivate them instead."
              confirmLabel="Delete venue"
              variant="danger"
              pending={status.pending}
              onConfirm={confirmDelete}
            />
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
