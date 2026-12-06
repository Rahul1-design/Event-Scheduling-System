"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/fields";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { VerifyResult } from "@/lib/types";
import { useAction } from "@/lib/useAction";

const outcomes: Record<VerifyResult["result"], { title: string; tone: string }> = {
  CHECKED_IN: { title: "Admitted. Ticket checked in.", tone: "border-ok/40 bg-ok-soft text-ok" },
  VALID: { title: "Valid ticket (not checked in yet).", tone: "border-accent/40 bg-accent-soft text-accent-strong" },
  ALREADY_USED: { title: "Already used. Do not admit.", tone: "border-danger/40 bg-danger-soft text-danger" },
  CANCELLED: { title: "Cancelled ticket. Do not admit.", tone: "border-danger/40 bg-danger-soft text-danger" },
  INVALID: { title: "Not a valid ticket code. Do not admit.", tone: "border-danger/40 bg-danger-soft text-danger" },
};

function VerifyContent() {
  const { request } = useAuth();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const action = useAction();

  function check(checkIn: boolean) {
    setResult(null);
    void action.run(async () => {
      setResult(await request<VerifyResult>("/tickets/verify", { method: "POST", body: { code: code.trim(), checkIn } }));
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <PageHeader title="Verify tickets" description="Paste or type the code from an attendee's ticket. You can only verify tickets for your own events and venues." />
      <Card>
        <form className="flex flex-col gap-4" onSubmit={(e: FormEvent) => { e.preventDefault(); check(true); }}>
          <TextField label="Ticket code" name="code" required minLength={10} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          {action.error ? <ErrorState message={action.error} /> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" pending={action.pending}>Check in</Button>
            <Button variant="secondary" disabled={action.pending || code.trim().length < 10} onClick={() => check(false)}>Look up only</Button>
          </div>
        </form>
      </Card>
      {result ? (
        <div role="status" className={`rounded-md border p-4 ${outcomes[result.result].tone}`}>
          <p className="font-semibold">{outcomes[result.result].title}</p>
          {result.ticket ? (
            <dl className="mt-2 grid gap-1 text-sm">
              <div>Event: {result.ticket.eventTitle}</div>
              <div>Attendee: {result.ticket.attendeeName} ({result.ticket.tier === "VIP" ? "VIP" : "Regular"})</div>
              <div>Venue: {result.ticket.venueName ?? "n/a"}</div>
              {result.ticket.usedAt ? <div>Checked in: {formatDateTime(result.ticket.usedAt)}</div> : null}
            </dl>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Protected roles={["VENUE_MANAGER", "EVENT_ORGANIZER"]}>
      <VerifyContent />
    </Protected>
  );
}
