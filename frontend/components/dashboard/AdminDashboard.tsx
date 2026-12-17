"use client";

import Link from "next/link";
import { Card, SectionTitle } from "@/components/Card";
import { DonutChart } from "@/components/charts";
import { Icon } from "@/components/Icon";
import { Stat } from "@/components/Stat";
import type { DashboardData } from "@/lib/dashboard";

type AdminData = Extract<DashboardData, { role: "ADMIN" }>;

const quickLinks = [
  { href: "/events", label: "Events", description: "Review every event across the platform", icon: "calendar-days" as const },
  { href: "/venues", label: "Venues", description: "Browse venue capacity and availability", icon: "building" as const },
  { href: "/account", label: "Account", description: "Update your profile and password", icon: "user" as const },
];

export function AdminDashboard({ data }: { data: AdminData }) {
  const inactive = Math.max(0, data.stats.users - data.stats.activeUsers);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Accounts" value={data.stats.users} icon="users" tone="brand" />
        <Stat label="Active accounts" value={data.stats.activeUsers} icon="check-circle" tone="ok" />
        <Stat label="Venues" value={data.stats.venues} icon="building" tone="gold" />
        <Stat label="Upcoming events" value={data.stats.upcomingEvents} icon="calendar-days" tone="brand" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card>
          <SectionTitle>Account status</SectionTitle>
          <DonutChart
            title="Account status"
            centerLabel="Accounts"
            data={[
              { label: "Active accounts", value: data.stats.activeUsers, tone: "ok" },
              { label: "Inactive accounts", value: inactive, tone: "neutral" },
            ]}
          />
        </Card>

        <Card>
          <SectionTitle>Quick links</SectionTitle>
          <div className="flex flex-col gap-2">
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-center gap-3 rounded-xl border border-line bg-canvas/40 p-3.5 transition-all hover:border-accent hover:bg-surface"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
                  <Icon name={link.icon} className="h-[1.1rem] w-[1.1rem]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{link.label}</span>
                  <span className="block text-xs text-muted">{link.description}</span>
                </span>
                <Icon name="arrow-right" className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-strong" />
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
