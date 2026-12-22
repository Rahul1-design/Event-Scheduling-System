"use client";

import { AdminDashboard } from "@/components/dashboard/AdminDashboard";
import { AttendeeDashboard } from "@/components/dashboard/AttendeeDashboard";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { ManagerDashboard } from "@/components/dashboard/ManagerDashboard";
import { OrganizerDashboard } from "@/components/dashboard/OrganizerDashboard";
import { Icon } from "@/components/Icon";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { useAuth } from "@/lib/auth";
import type { DashboardData } from "@/lib/dashboard";
import type { RoleName } from "@/lib/types";
import { useQuery } from "@/lib/useQuery";

const roleLabel: Record<RoleName, string> = {
  ADMIN: "Administrator",
  VENUE_MANAGER: "Venue manager",
  EVENT_ORGANIZER: "Event organizer",
  ATTENDEE: "Attendee",
};

const roleDescription: Record<RoleName, string> = {
  ADMIN: "Platform activity and quick links to manage events and venues.",
  VENUE_MANAGER: "Track approvals, venue availability and booking performance.",
  EVENT_ORGANIZER: "Manage events, find venue availability and process bookings.",
  ATTENDEE: "Discover events, manage bookings and keep your tickets ready.",
};

function DashboardContent() {
  const { user } = useAuth();
  const query = useQuery<DashboardData>("/dashboard");
  if (!user) return null;

  const firstName = user.name.split(" ")[0] ?? user.name;
  const actions =
    user.role === "EVENT_ORGANIZER" ? (
      <LinkButton href="/events/new" size="sm" className="gap-1.5">
        <Icon name="plus" className="h-4 w-4" />
        New event
      </LinkButton>
    ) : user.role === "VENUE_MANAGER" ? (
      <LinkButton href="/venues/new" size="sm" className="gap-1.5">
        <Icon name="plus" className="h-4 w-4" />
        Add venue
      </LinkButton>
    ) : user.role === "ATTENDEE" ? (
      <LinkButton href="/events" size="sm" className="gap-1.5">
        <Icon name="search" className="h-4 w-4" />
        Browse events
      </LinkButton>
    ) : undefined;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <DashboardSidebar role={user.role} userName={user.name} />
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <PageHeader
          eyebrow={roleLabel[user.role]}
          title={`Welcome back, ${firstName}`}
          description={roleDescription[user.role]}
          actions={actions}
        />
        <Query query={query}>
          {(data) => {
            if (data.role === "ADMIN") return <AdminDashboard data={data} />;
            if (data.role === "VENUE_MANAGER") return <ManagerDashboard data={data} onChanged={query.reload} />;
            if (data.role === "EVENT_ORGANIZER") return <OrganizerDashboard data={data} />;
            return <AttendeeDashboard data={data} />;
          }}
        </Query>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Protected>
      <DashboardContent />
    </Protected>
  );
}
