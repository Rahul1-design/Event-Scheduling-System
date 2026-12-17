"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/fields";
import { Icon, type IconName } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { VerifyResult } from "@/lib/types";
import { useAction } from "@/lib/useAction";

const outcomes: Record<VerifyResult["result"], { title: string; detail: string; tone: string; icon: IconName }> = {
  CHECKED_IN: {
    title: "Admitted. Ticket checked in.",
    detail: "The attendee can now enter.",
    tone: "border-ok/35 bg-ok-soft text-ok",
    icon: "check",
  },
  VALID: {
    title: "Valid ticket (not checked in yet).",
    detail: "The code is genuine and unused.",
    tone: "border-accent/35 bg-accent-soft text-accent-strong",
    icon: "ticket",
  },
  ALREADY_USED: {
    title: "Already used. Do not admit.",
    detail: "This ticket code has been checked in before.",
    tone: "border-danger/35 bg-danger-soft text-danger",
    icon: "alert-circle",
  },
  CANCELLED: {
    title: "Cancelled ticket. Do not admit.",
    detail: "This ticket was cancelled after a refund or booking cancellation.",
    tone: "border-danger/35 bg-danger-soft text-danger",
    icon: "alert-circle",
  },
  INVALID: {
    title: "Not a valid ticket code. Do not admit.",
    detail: "Check the code for typos or ask the attendee for their original ticket.",
    tone: "border-danger/35 bg-danger-soft text-danger",
    icon: "alert-circle",
  },
};

function VerifyContent() {
  const { request } = useAuth();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const action = useAction();

  function check(checkIn: boolean) {
    setResult(null);
    void action.run(async () => {
      const response = await request<VerifyResult>("/tickets/verify", { method: "POST", body: { code: code.trim(), checkIn } });
      setResult(response);
      if (checkIn) {
        if (response.result === "CHECKED_IN") toast("Ticket checked in.", "success");
        else toast(outcomes[response.result].title, response.result === "VALID" ? "info" : "error");
      }
    }, "Could not verify this ticket");
  }

  const outcome = result ? outcomes[result.result] : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <PageHeader
        title="Verify tickets"
        description="Paste or type the code from an attendee's ticket. You can only verify tickets for your own events and venues."
      />
      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            check(true);
          }}
        >
          <TextField
            label="Ticket code"
            name="code"
            required
            minLength={10}
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setResult(null);
            }}
            autoComplete="off"
            placeholder="Paste the ticket code here"
            className="font-mono"
          />
          {action.error ? <ErrorState message={action.error} /> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" pending={action.pending} className="gap-1.5">
              <Icon name="check" className="h-4 w-4" />
              Check in
            </Button>
            <Button variant="secondary" disabled={action.pending || code.trim().length < 10} onClick={() => check(false)}>
              Look up only
            </Button>
          </div>
        </form>
      </Card>
      {result && outcome ? (
        <div role="status" aria-live="polite" className={`animate-page rounded-2xl border p-5 ${outcome.tone}`}>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface/70">
              <Icon name={outcome.icon} className="h-[1.15rem] w-[1.15rem]" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-bold tracking-tight">{outcome.title}</p>
              <p className="mt-0.5 text-sm opacity-80">{outcome.detail}</p>
            </div>
          </div>
          {result.ticket ? (
            <dl className="mt-4 grid gap-2 rounded-xl bg-surface/60 p-4 text-sm text-ink sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Event</dt>
                <dd className="mt-0.5 font-medium">{result.ticket.eventTitle}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Attendee</dt>
                <dd className="mt-0.5 font-medium">
                  {result.ticket.attendeeName} ({result.ticket.tier === "VIP" ? "VIP" : "Regular"})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Venue</dt>
                <dd className="mt-0.5 font-medium">{result.ticket.venueName ?? "n/a"}</dd>
              </div>
              {result.ticket.usedAt ? (
                <div>
                  <dt className="text-xs text-muted">Checked in</dt>
                  <dd className="mt-0.5 font-medium">{formatDateTime(result.ticket.usedAt)}</dd>
                </div>
              ) : null}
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
