"use client";

import { useRouter } from "next/navigation";
import { Card } from "@/components/Card";
import { EventForm } from "@/components/EventForm";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { useAuth } from "@/lib/auth";
import type { EventItem } from "@/lib/types";
import { useToast } from "@/lib/toast";

function NewEvent() {
  const router = useRouter();
  const { request } = useAuth();
  const { toast } = useToast();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        title="Create an event"
        description="Describe the event and build its single-day, continuous multi-day or daily recurring schedule. Pick a venue now to check availability before saving, or save as a draft first."
      />
      <Card>
        <EventForm
          submitLabel="Save event"
          onSubmit={async (values) => {
            const { event } = await request<{ event: EventItem }>("/events", { method: "POST", body: values });
            toast(
              event.status === "PENDING_APPROVAL"
                ? "Event created and sent to the venue manager for approval."
                : "Event saved as a draft. Choose a venue and time when you are ready.",
              "success",
            );
            router.push(`/events/${event.id}`);
          }}
        />
      </Card>
    </div>
  );
}

export default function NewEventPage() {
  return (
    <Protected roles={["EVENT_ORGANIZER"]}>
      <NewEvent />
    </Protected>
  );
}
