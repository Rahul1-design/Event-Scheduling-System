"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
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

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function DashboardSidebar({ role, userName }: { role: RoleName; userName: string }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const items = navByRole[role];

  return (
    <>
      <aside
        aria-label="Dashboard sidebar"
        className={`sticky top-24 hidden max-h-[calc(100vh-7rem)] shrink-0 flex-col overflow-y-auto rounded-xl border border-line bg-surface p-3 lg:flex ${
          collapsed ? "w-[4.75rem]" : "w-64"
        }`}
      >
        <div className={`mb-3 flex items-center ${collapsed ? "justify-center" : "justify-between"} gap-2 px-1`}>
          {!collapsed ? (
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-[0.08em] text-muted uppercase">Workspace</p>
              <p className="truncate text-base font-semibold text-ink">{roleLabel[role]}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <Icon name={collapsed ? "chevron-right" : "chevron-left"} className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Dashboard navigation" className="flex flex-col gap-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            const isAccount = item.href === "/account";
            return (
              <div
                key={item.href}
                className={isAccount ? "mt-2 border-t border-line pt-2" : undefined}
              >
                <Link
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-base transition-colors ${
                    collapsed ? "justify-center px-0" : ""
                  } ${
                    active
                      ? "bg-canvas font-semibold text-ink before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-accent before:content-['']"
                      : "font-medium text-body hover:bg-canvas/70 hover:text-ink"
                  }`}
                >
                  <Icon
                    name={item.icon}
                    className={`h-[1.1rem] w-[1.1rem] shrink-0 ${active ? "text-accent-strong" : "text-muted"}`}
                  />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-line pt-3">
          {collapsed ? (
            <span
              title={userName}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-canvas text-sm font-bold text-ink"
            >
              {initials(userName)}
            </span>
          ) : (
            <div className="flex items-center gap-2.5 px-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-sm font-bold text-ink">
                {initials(userName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{userName}</p>
                <p className="text-sm text-muted">Signed in</p>
              </div>
            </div>
          )}
        </div>
      </aside>

      <div className="hidden items-center overflow-x-auto rounded-xl border border-line bg-surface p-1.5 md:flex lg:hidden">
        <nav aria-label="Dashboard navigation" className="flex items-center gap-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-base transition-colors ${
                  active
                    ? "border-line bg-canvas font-semibold text-ink"
                    : "border-transparent font-medium text-body hover:bg-canvas/70 hover:text-ink"
                }`}
              >
                <Icon
                  name={item.icon}
                  className={`h-4 w-4 shrink-0 ${active ? "text-accent-strong" : "text-muted"}`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
