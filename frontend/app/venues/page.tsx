"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { TextField } from "@/components/fields";
import { Button } from "@/components/Button";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import type { Venue } from "@/lib/types";
import { useQuery } from "@/lib/useQuery";

function VenuesContent() {
  const { user } = useAuth();
  const isManager = user?.role === "VENUE_MANAGER";
  const [city, setCity] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [mine, setMine] = useState(false);
  const [applied, setApplied] = useState({ city: "", minCapacity: "", mine: false });

  const params = new URLSearchParams();
  if (applied.city) params.set("city", applied.city);
  if (applied.minCapacity) params.set("minCapacity", applied.minCapacity);
  if (isManager && applied.mine) params.set("mine", "true");
  const query = useQuery<{ venues: Venue[] }>(`/venues${params.size ? `?${params}` : ""}`);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplied({ city, minCapacity, mine });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Venues"
        description="Browse venues and the time they have published for events."
        actions={isManager ? <LinkButton href="/venues/new">Add venue</LinkButton> : undefined}
      />
      <Card>
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
          <TextField label="City" name="city" value={city} onChange={(e) => setCity(e.target.value)} />
          <TextField label="Minimum seats" name="minCapacity" type="number" min={1} value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)} />
          {isManager ? (
            <label className="flex h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
              Only my venues
            </label>
          ) : null}
          <Button type="submit">Apply filters</Button>
        </form>
      </Card>
      <Query query={query}>
        {({ venues }) =>
          venues.length === 0 ? (
            <EmptyState
              title="No venues match"
              description={isManager ? "Add your first venue, then publish the time windows when it can be booked." : "Try a different city or a smaller minimum capacity."}
              action={isManager ? <LinkButton href="/venues/new">Add venue</LinkButton> : undefined}
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {venues.map((venue) => (
                <li key={venue.id}>
                  <Link href={`/venues/${venue.id}`} className="block h-full rounded-xl border border-line bg-surface p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold text-ink">{venue.name}</h2>
                      {!venue.isActive ? <StatusBadge status="INACTIVE" /> : null}
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {venue.address}, {venue.city}
                    </p>
                    <p className="mt-3 text-sm text-ink">{venue.capacity.toLocaleString()} seats</p>
                    {venue.manager ? <p className="text-xs text-muted">Managed by {venue.manager.name}</p> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
    </div>
  );
}

export default function VenuesPage() {
  return (
    <Protected>
      <VenuesContent />
    </Protected>
  );
}
