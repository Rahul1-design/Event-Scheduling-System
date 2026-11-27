"use client";

import { FormEvent, useState } from "react";
import type { Venue } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { Button } from "./Button";
import { ErrorState } from "./ErrorState";
import { TextAreaField, TextField } from "./fields";

export type VenueValues = { name: string; address: string; city: string; capacity: number; description?: string };

type VenueFormProps = {
  initial?: Venue;
  submitLabel: string;
  onSubmit: (values: VenueValues) => Promise<unknown>;
  onCancel?: () => void;
};

export function VenueForm({ initial, submitLabel, onSubmit, onCancel }: VenueFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? ""));
  const [description, setDescription] = useState(initial?.description ?? "");
  const { run, pending, error } = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => onSubmit({ name, address, city, capacity: Number(capacity), description: description || undefined }));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error ? <ErrorState message={error} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Venue name" name="name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Capacity (seats)" name="capacity" type="number" required min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        <TextField label="Address" name="address" required minLength={3} value={address} onChange={(e) => setAddress(e.target.value)} />
        <TextField label="City" name="city" required minLength={2} value={city} onChange={(e) => setCity(e.target.value)} />
      </div>
      <TextAreaField label="Description" name="description" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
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
