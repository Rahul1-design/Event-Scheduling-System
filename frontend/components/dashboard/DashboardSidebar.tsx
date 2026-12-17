"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { RoleName } from "@/lib/types";

type NavItem = { href: string; label: string; icon: IconName };

const navByRole: Record<RoleName, NavItem[]> = {
  ADMIN: [
    { href: "/dashboard", label: "Overview", icon: "layout-dashboard" },
    { href: "/events", label: "Events", icon: "calendar-days" },
    { href: "/venues", label: "Venues", icon: "building" },
    { href: "/account", label: "Account", icon: "user" },
  ],
  VENUE_MANAGER: [
    { href: "/dashboard", label: "Overview", icon: "layout-dashboard" },
    { href: "/venues", label: "My venues", icon: "building" },
    { href: "/events", label: "Events", icon: "calendar-days" },
    { href: "/verify", label: "Verify tickets", icon: "shield" },
    { href: "/account", label: "Account", icon: "user" },
  ],
  EVENT_ORGANIZER: [
    { href: "/dashboard", label: "Overview", icon: "layout-dashboard" },
    { href: "/events", label: "My events", icon: "calendar-days" },
    { href: "/venues", label: "Find venues", icon: "building" },
    { href: "/verify", label: "Verify tickets", icon: "shield" },
    { href: "/account", label: "Account", icon: "user" },
  ],
  ATTENDEE: [
    { href: "/dashboard", label: "Overview", icon: "layout-dashboard" },
    { href: "/events", label: "Browse events", icon: "calendar-days" },
    { href: "/bookings", label: "My bookings", icon: "ticket" },
    { href: "/tickets", label: "My tickets", icon: "ticket" },
    { href: "/account", label: "Account", icon: "user" },
  ],
};

const roleLabel: Record<RoleName, string> = {
  ADMIN: "Administrator",
  VENUE_MANAGER: "Venue manager",
  EVENT_ORGANIZER: "Event organizer",
  ATTENDEE: "Attendee",
};

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardSidebar({ role, userName }: { role: RoleName; userName: string }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const items = navByRole[role];

  return (
    <>
      <aside
        className={`sticky top-24 hidden shrink-0 flex-col rounded-2xl border border-line bg-surface p-3 shadow-sm transition-[width] duration-300 lg:flex ${
          collapsed ? "w-[4.6rem]" : "w-60"
        }`}
      >
        <div className={`mb-3 flex items-center ${collapsed ? "justify-center" : "justify-between"} gap-2 px-1`}>
          {!collapsed ? (
            <div className="min-w-0">
              <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-muted uppercase">Workspace</p>
              <p className="truncate text-sm font-semibold text-ink">{roleLabel[role]}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line text-muted transition-colors hover:border-accent hover:bg-canvas hover:text-ink"
          >
            <Icon name={collapsed ? "chevron-right" : "chevron-left"} className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Dashboard navigation" className="flex flex-col gap-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  collapsed ? "justify-center px-0" : ""
                } ${active ? "bg-accent-soft text-accent-strong" : "text-body hover:bg-canvas hover:text-ink"}`}
              >
                <Icon name={item.icon} className="h-[1.1rem] w-[1.1rem] shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className={`mt-4 border-t border-line pt-3 ${collapsed ? "flex flex-col items-center gap-2" : "flex items-center justify-between gap-2"}`}>
          {!collapsed ? (
            <div className="min-w-0 px-1">
              <p className="truncate text-xs font-medium text-ink">{userName}</p>
              <p className="text-[0.68rem] text-muted">Signed in</p>
            </div>
          ) : null}
          <ThemeToggle variant="surface" />
        </div>
      </aside>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
        <nav aria-label="Dashboard navigation" className="flex items-center gap-1.5">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-primary bg-accent-soft text-accent-strong"
                    : "border-line bg-surface text-body hover:border-accent"
                }`}
              >
                <Icon name={item.icon} className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <ThemeToggle variant="surface" className="shrink-0" />
      </div>
    </>
  );
}
