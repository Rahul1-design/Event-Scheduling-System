"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { formatRange } from "@/lib/format";
import type { Ticket } from "@/lib/types";
import { useQuery } from "@/lib/useQuery";

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={() => {
        void navigator.clipboard?.writeText(code).then(() => setCopied(true));
      }}
    >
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
            <EmptyState title="No tickets yet" description="Tickets are issued as soon as a confirmed booking is paid." action={<LinkButton href="/bookings" variant="secondary">Go to my bookings</LinkButton>} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {tickets.map((t) => (
                <li key={t.id} className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
                  <div className="flex items-start justify-between gap-2 border-b border-dashed border-line p-4">
                    <div>
                      <Link href={`/events/${t.event.id}`} className="font-semibold text-accent-strong hover:underline">{t.event.title}</Link>
                      <p className="text-sm text-muted">{formatRange(t.event.startsAt, t.event.endsAt)}</p>
                      <p className="text-sm text-muted">{t.event.venue ? `${t.event.venue.name}, ${t.event.venue.city}` : ""}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={t.status} />
                      <StatusBadge status={t.booking.tier} />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 p-4">
                    <code className="break-all rounded bg-canvas p-2 text-xs text-ink">{t.code}</code>
                    {t.status === "VALID" ? <div><CopyCode code={t.code} /></div> : null}
                  </div>
                </li>
              ))}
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
