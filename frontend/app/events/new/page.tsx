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
      <PageHeader title="Create an event" description="Describe the event first. You will choose a venue and time on the next screen." />
      <Card>
        <EventForm
          submitLabel="Save and continue"
          onSubmit={async (values) => {
            const { event } = await request<{ event: EventItem }>("/events", { method: "POST", body: values });
            toast("Event created. Choose a venue and time next.", "success");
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
