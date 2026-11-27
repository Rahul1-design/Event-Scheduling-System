type Tone = "neutral" | "accent" | "ok" | "caution" | "danger";

const tones: Record<Tone, string> = {
  neutral: "bg-canvas text-muted border-line",
  accent: "bg-accent-soft text-accent-strong border-accent/30",
  ok: "bg-ok-soft text-ok border-ok/30",
  caution: "bg-caution-soft text-caution border-caution/30",
  danger: "bg-danger-soft text-danger border-danger/30",
};

const labels: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_APPROVAL: { label: "Awaiting approval", tone: "caution" },
  SCHEDULED: { label: "Scheduled", tone: "ok" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  PENDING: { label: "Pending", tone: "caution" },
  CONFIRMED: { label: "Confirmed", tone: "ok" },
  WAITLISTED: { label: "Waitlisted", tone: "caution" },
  PAID: { label: "Paid", tone: "ok" },
  FAILED: { label: "Payment failed", tone: "danger" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
  VALID: { label: "Valid", tone: "ok" },
  USED: { label: "Used", tone: "neutral" },
  VIP: { label: "VIP", tone: "accent" },
  REGULAR: { label: "Regular", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "ok" },
  INACTIVE: { label: "Inactive", tone: "danger" },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const entry = labels[status] ?? { label: status, tone: "neutral" as Tone };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[entry.tone]}`}>
      {label ?? entry.label}
    </span>
  );
}
