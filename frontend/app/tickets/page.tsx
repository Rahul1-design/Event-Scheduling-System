"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { formatRange } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { Ticket } from "@/lib/types";
import { useQuery } from "@/lib/useQuery";

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast("Ticket code copied.", "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy the code. Select and copy it manually instead.", "error");
    }
  }

  return (
    <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => void copy()}>
      <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
      {copied ? "Copied" : "Copy code"}
    </Button>
  );
}

function TicketsContent() {
  const query = useQuery<{ tickets: Ticket[] }>("/tickets");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My tickets" description="Show the ticket code at the entrance. Each code admits one person, once." />
      <Query query={query}>
        {({ tickets }) =>
          tickets.length === 0 ? (
            <EmptyState
              title="No tickets yet"
              description="Tickets are issued as soon as a confirmed booking is paid."
              action={<LinkButton href="/bookings" variant="secondary">Go to my bookings</LinkButton>}
              icon="ticket"
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {tickets.map((ticket) => {
                const valid = ticket.status === "VALID";
                return (
                  <li
                    key={ticket.id}
                    className={`card-surface overflow-hidden rounded-2xl${valid ? "" : " opacity-75"}`}
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-dashed border-line bg-gradient-to-br from-accent-soft/70 to-transparent p-5">
                      <div className="min-w-0">
                        <Link
                          href={`/events/${ticket.event.id}`}
                          className="font-display text-lg leading-tight font-bold tracking-tight text-ink transition-colors hover:text-accent-strong"
                        >
                          {ticket.event.title}
                        </Link>
                        <p className="mt-1.5 flex items-center gap-2 text-sm text-muted">
                          <Icon name="calendar-days" className="h-4 w-4 shrink-0 text-accent-strong/80" />
                          {formatRange(ticket.event.startsAt, ticket.event.endsAt)}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                          <Icon name="map-pin" className="h-4 w-4 shrink-0 text-accent-strong/80" />
                          {ticket.event.venue ? `${ticket.event.venue.name}, ${ticket.event.venue.city}` : "Venue to be confirmed"}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <StatusBadge status={ticket.status} />
                        <StatusBadge status={ticket.booking.tier} />
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 p-5">
                      <div>
                        <p className="mb-1.5 text-xs font-medium tracking-wide text-muted uppercase">Ticket code</p>
                        <code className="block rounded-xl border border-line bg-canvas px-3.5 py-3 font-mono text-sm break-all text-ink">
                          {ticket.code}
                        </code>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {valid ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                              <Icon name="ticket" className="h-3.5 w-3.5 text-accent-strong" />
                              Admits one person, once
                            </span>
                            <CopyCode code={ticket.code} />
                          </>
                        ) : (
                          <p className="text-xs text-muted">
                            {ticket.status === "USED" ? "This ticket has already been checked in." : "This ticket is no longer valid."}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Query>
    </div>
  );
}

export default function TicketsPage() {
  return (
    <Protected roles={["ATTENDEE"]}>
      <TicketsContent />
    </Protected>
  );
}
