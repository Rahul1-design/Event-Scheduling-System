"use client";

import { useRouter } from "next/navigation";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { VenueForm } from "@/components/VenueForm";
import { useAuth } from "@/lib/auth";
import type { Venue } from "@/lib/types";

function NewVenue() {
  const router = useRouter();
  const { request } = useAuth();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title="Add a venue" description="After saving, publish the time windows when organizers can book it." />
      <Card>
        <VenueForm
          submitLabel="Save venue"
          onSubmit={async (values) => {
            const { venue } = await request<{ venue: Venue }>("/venues", { method: "POST", body: values });
            router.push(`/venues/${venue.id}`);
          }}
        />
      </Card>
    </div>
  );
}

export default function NewVenuePage() {
  return (
    <Protected roles={["VENUE_MANAGER"]}>
      <NewVenue />
    </Protected>
  );
}
