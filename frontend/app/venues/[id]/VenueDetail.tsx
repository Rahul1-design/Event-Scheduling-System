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
import type { Availability, Venue, VenueClosure, VenueScheduleData, VenueSpecialHours } from "@/lib/types";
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

function VenueExceptions({
  venueId,
  specialHours,
  closures,
  onChange,
}: {
  venueId: string;
  specialHours: VenueSpecialHours[];
  closures: VenueClosure[];
  onChange: () => void;
}) {
  const { request } = useAuth();
  const [specialStart, setSpecialStart] = useState("");
  const [specialEnd, setSpecialEnd] = useState("");
  const [specialNote, setSpecialNote] = useState("");
  const [closureStart, setClosureStart] = useState("");
  const [closureEnd, setClosureEnd] = useState("");
  const [closureReason, setClosureReason] = useState("");
  const [removing, setRemoving] = useState<{ kind: "special" | "closure"; id: string; label: string } | null>(null);
  const addSpecial = useAction();
  const addClosure = useAction();
  const remove = useAction();

  async function submitSpecial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await addSpecial.run(
      () =>
        request(`/venues/${venueId}/special-hours`, {
          method: "POST",
          body: {
            startsAt: localInputToIso(specialStart),
            endsAt: localInputToIso(specialEnd),
            note: specialNote.trim() || undefined,
          },
        }),
      "Could not add special opening hours",
      "Special opening hours added.",
    );
    if (ok) {
      setSpecialStart("");
      setSpecialEnd("");
      setSpecialNote("");
      onChange();
    }
  }

  async function submitClosure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await addClosure.run(
      () =>
        request(`/venues/${venueId}/closures`, {
          method: "POST",
          body: {
            startsAt: localInputToIso(closureStart),
            endsAt: localInputToIso(closureEnd),
            reason: closureReason.trim() || undefined,
          },
        }),
      "Could not add the closure",
      "Closure added. Organizers can no longer book during this time.",
    );
    if (ok) {
      setClosureStart("");
      setClosureEnd("");
      setClosureReason("");
      onChange();
    }
  }

  function confirmRemove() {
    if (!removing) return;
    const path = removing.kind === "special" ? "special-hours" : "closures";
    void remove
      .run(
        () => request(`/venues/${venueId}/${path}/${removing.id}`, { method: "DELETE" }),
        "Could not remove this exception",
        removing.kind === "special" ? "Special opening hours removed." : "Closure removed.",
      )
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
        <SectionTitle>Special opening hours</SectionTitle>
        <p className="mb-4 text-sm leading-6 text-muted">
          Add extra bookable time outside the regular availability windows, such as a holiday opening. These hours cannot overlap each other.
        </p>
        <form onSubmit={submitSpecial} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="From" name="specialFrom" type="datetime-local" required value={specialStart} onChange={(e) => setSpecialStart(e.target.value)} />
            <TextField label="Until" name="specialUntil" type="datetime-local" required value={specialEnd} onChange={(e) => setSpecialEnd(e.target.value)} />
          </div>
          <TextField label="Note (optional)" name="specialNote" maxLength={200} value={specialNote} onChange={(e) => setSpecialNote(e.target.value)} placeholder="For example: Holiday opening hours" />
          <div>
            <Button type="submit" pending={addSpecial.pending}>
              Add special hours
            </Button>
          </div>
        </form>
        {addSpecial.error ? <div className="mt-3"><ErrorState message={addSpecial.error} /></div> : null}
        {specialHours.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-4 text-sm text-muted">No special opening hours yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {specialHours.map((window) => (
              <li key={window.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="flex min-w-0 flex-wrap items-center gap-2 text-ink">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden />
                  <span>{formatRange(window.startsAt, window.endsAt)}</span>
                  {window.note ? <span className="text-xs text-muted">· {window.note}</span> : null}
                </span>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={remove.pending}
                  onClick={() => setRemoving({ kind: "special", id: window.id, label: `${formatRange(window.startsAt, window.endsAt)} special opening hours` })}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle>Closures</SectionTitle>
        <p className="mb-4 text-sm leading-6 text-muted">
          Block time off, such as maintenance or a private day. Closures override both regular availability and special opening hours.
        </p>
        <form onSubmit={submitClosure} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="From" name="closureFrom" type="datetime-local" required value={closureStart} onChange={(e) => setClosureStart(e.target.value)} />
            <TextField label="Until" name="closureUntil" type="datetime-local" required value={closureEnd} onChange={(e) => setClosureEnd(e.target.value)} />
          </div>
          <TextField label="Reason (optional)" name="closureReason" maxLength={200} value={closureReason} onChange={(e) => setClosureReason(e.target.value)} placeholder="For example: Annual maintenance" />
          <div>
            <Button type="submit" variant="danger" pending={addClosure.pending}>
              Add closure
            </Button>
          </div>
        </form>
        {addClosure.error ? <div className="mt-3"><ErrorState message={addClosure.error} /></div> : null}
        {closures.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-4 text-sm text-muted">No closures scheduled.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {closures.map((closure) => (
              <li key={closure.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="flex min-w-0 flex-wrap items-center gap-2 text-ink">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-danger" aria-hidden />
                  <span>{formatRange(closure.startsAt, closure.endsAt)}</span>
                  {closure.reason ? <span className="text-xs text-muted">· {closure.reason}</span> : null}
                </span>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={remove.pending}
                  onClick={() => setRemoving({ kind: "closure", id: closure.id, label: `${formatRange(closure.startsAt, closure.endsAt)} closure` })}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {remove.error ? <ErrorState message={remove.error} /> : null}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => {
          if (!remove.pending) setRemoving(null);
        }}
        title={removing?.kind === "special" ? "Remove these special opening hours?" : "Remove this closure?"}
        message={
          removing
            ? removing.kind === "special"
              ? `${removing.label} will no longer be bookable unless covered by regular availability.`
              : `${removing.label} will stop blocking this venue, so organizers may be able to book it again.`
            : ""
        }
        confirmLabel="Remove"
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
  const scheduleQuery = useQuery<VenueScheduleData>(`/venues/${id}/schedule`);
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
              <Query query={scheduleQuery}>
                {(schedule) => (
                  <VenueTimeline
                    availability={schedule.availability}
                    specialHours={schedule.specialHours}
                    closures={schedule.closures}
                    busy={schedule.busy}
                  />
                )}
              </Query>
            </Card>
            {owner ? (
              <AvailabilityManager venueId={id} windows={venue.availability ?? []} onChange={reloadAll} />
            ) : null}
            {owner ? (
              <VenueExceptions
                venueId={id}
                specialHours={venue.specialHours ?? []}
                closures={venue.closures ?? []}
                onChange={reloadAll}
              />
            ) : null}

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
