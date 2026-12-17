"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { TextField } from "@/components/fields";
import { Icon } from "@/components/Icon";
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

  function resetFilters() {
    setCity("");
    setMinCapacity("");
    setMine(false);
    setApplied({ city: "", minCapacity: "", mine: false });
  }

  const hasFilters = Boolean(city || minCapacity || (isManager && mine) || applied.city || applied.minCapacity || applied.mine);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Venues"
        description="Browse venues and the time they have published for events."
        actions={isManager ? <LinkButton href="/venues/new" className="gap-1.5"><Icon name="plus" className="h-4 w-4" />Add venue</LinkButton> : undefined}
      />
      <Card>
        <form onSubmit={applyFilters} className={`grid gap-3 sm:items-end ${isManager ? "sm:grid-cols-[1fr_1fr_auto_auto]" : "sm:grid-cols-[1fr_1fr_auto]"}`}>
          <TextField label="City" name="city" placeholder="e.g. Kathmandu" value={city} onChange={(e) => setCity(e.target.value)} />
          <TextField label="Minimum seats" name="minCapacity" type="number" min={1} placeholder="Any capacity" value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)} />
          {isManager ? (
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-accent">
              <input type="checkbox" className="h-4 w-4 accent-[var(--app-primary)]" checked={mine} onChange={(e) => setMine(e.target.checked)} />
              Only my venues
            </label>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" className="gap-1.5">
              <Icon name="filter" className="h-4 w-4" />
              Apply filters
            </Button>
            {hasFilters ? (
              <Button type="button" variant="ghost" onClick={resetFilters}>
                Reset
              </Button>
            ) : null}
          </div>
        </form>
      </Card>
      <Query query={query}>
        {({ venues }) =>
          venues.length === 0 ? (
            <EmptyState
              title="No venues match"
              description={isManager ? "Add your first venue, then publish the time windows when it can be booked." : "Try a different city or a smaller minimum capacity."}
              action={isManager ? <LinkButton href="/venues/new">Add venue</LinkButton> : hasFilters ? <Button variant="secondary" size="sm" onClick={resetFilters}>Clear filters</Button> : undefined}
              icon="building"
            />
          ) : (
            <>
              <p className="text-xs text-muted">{venues.length} venue{venues.length === 1 ? "" : "s"} found</p>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {venues.map((venue) => (
                  <li key={venue.id}>
                    <Link href={`/venues/${venue.id}`} className="card-surface lift group flex h-full flex-col rounded-2xl p-5">
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-strong transition-transform duration-300 group-hover:scale-105">
                          <Icon name="building" className="h-[1.15rem] w-[1.15rem]" />
                        </span>
                        {!venue.isActive ? <StatusBadge status="INACTIVE" /> : <StatusBadge status="ACTIVE" />}
                      </div>
                      <h2 className="mt-4 font-display text-xl leading-tight font-bold tracking-tight text-ink group-hover:text-accent-strong">
                        {venue.name}
                      </h2>
                      <p className="mt-2 flex items-start gap-2 text-sm text-muted">
                        <Icon name="map-pin" className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong/80" />
                        {venue.address}, {venue.city}
                      </p>
                      {venue.description ? (
                        <p className="mt-2 line-clamp-2 text-sm text-muted">{venue.description}</p>
                      ) : null}
                      <div className="mt-auto flex items-end justify-between gap-2 border-t border-line pt-4 text-sm">
                        <div>
                          <p className="font-semibold text-ink">{venue.capacity.toLocaleString()} seats</p>
                          {venue.manager ? <p className="text-xs text-muted">Managed by {venue.manager.name}</p> : null}
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-strong">
                          View
                          <Icon name="arrow-right" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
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
