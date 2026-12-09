"use client";

import { FormEvent, useState } from "react";
import { isoToLocalInput, localInputToIso } from "@/lib/format";
import type { EventItem } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { Button } from "./Button";
import { ErrorState } from "./ErrorState";
import { TextAreaField, TextField } from "./fields";

export type EventValues = {
  title: string;
  description?: string;
  expectedAttendees: number;
  durationMinutes: number;
  ticketPrice: number;
  vipTicketPrice: number | null;
  windowStart?: string;
  windowEnd?: string;
};

type EventFormProps = {
  initial?: EventItem;
  submitLabel: string;
  onSubmit: (values: EventValues) => Promise<unknown>;
  onCancel?: () => void;
};

export function EventForm({ initial, submitLabel, onSubmit, onCancel }: EventFormProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [attendees, setAttendees] = useState(String(initial?.expectedAttendees ?? ""));
  const [duration, setDuration] = useState(String(initial?.durationMinutes ?? 120));
  const [price, setPrice] = useState(String(initial ? Number(initial.ticketPrice) : 0));
  const [vipPrice, setVipPrice] = useState(initial?.vipTicketPrice ? String(Number(initial.vipTicketPrice)) : "");
  const [windowStart, setWindowStart] = useState(isoToLocalInput(initial?.windowStart));
  const [windowEnd, setWindowEnd] = useState(isoToLocalInput(initial?.windowEnd));
  const { run, pending, error } = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() =>
      onSubmit({
        title,
        description: description || undefined,
        expectedAttendees: Number(attendees),
        durationMinutes: Number(duration),
        ticketPrice: Number(price),
        vipTicketPrice: vipPrice === "" ? null : Number(vipPrice),
        windowStart: windowStart ? localInputToIso(windowStart) : undefined,
        windowEnd: windowEnd ? localInputToIso(windowEnd) : undefined,
      }),
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error ? <ErrorState message={error} /> : null}
      <TextField label="Event title" name="title" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextAreaField label="Description" name="description" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Expected attendees" name="attendees" type="number" required min={1} value={attendees} onChange={(e) => setAttendees(e.target.value)} hint="The venue must hold at least this many people." />
        <TextField label="Duration (minutes)" name="duration" type="number" required min={15} max={1440} step={15} value={duration} onChange={(e) => setDuration(e.target.value)} />
        <TextField label="Ticket price (Rs)" name="price" type="number" required min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} hint="Enter 0 for a free event." />
        <TextField label="VIP ticket price (Rs)" name="vipPrice" type="number" min={0} step="0.01" value={vipPrice} onChange={(e) => setVipPrice(e.target.value)} hint="Leave empty if there are no VIP tickets." />
      </div>
      <fieldset className="grid gap-4 rounded-xl border border-line bg-canvas/40 p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Preferred time window (optional)</legend>
        <TextField label="Earliest start" name="windowStart" type="datetime-local" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} hint="Used when the system picks a venue and time for you." />
        <TextField label="Latest finish" name="windowEnd" type="datetime-local" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} />
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" pending={pending}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
