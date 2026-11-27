"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import type { RoleName } from "@/lib/types";

const navByRole: Record<RoleName, Array<{ href: string; label: string }>> = {
  VENUE_MANAGER: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/venues", label: "Venues" },
    { href: "/events", label: "Events" },
    { href: "/verify", label: "Verify tickets" },
    { href: "/users", label: "Users" },
  ],
  EVENT_ORGANIZER: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/events", label: "My events" },
    { href: "/venues", label: "Venues" },
    { href: "/verify", label: "Verify tickets" },
  ],
  ATTENDEE: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/events", label: "Browse events" },
    { href: "/bookings", label: "My bookings" },
    { href: "/tickets", label: "My tickets" },
  ],
};

const roleLabel: Record<RoleName, string> = {
  VENUE_MANAGER: "Venue manager",
  EVENT_ORGANIZER: "Event organizer",
  ATTENDEE: "Attendee",
};

export function SiteHeader() {
  const { user, ready, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await logout();
    router.push("/");
  }

  const linkClass = (href: string) =>
    `rounded-md px-2.5 py-1.5 ${pathname === href || pathname.startsWith(`${href}/`) ? "bg-accent-soft font-medium text-accent-strong" : "text-ink hover:bg-canvas"}`;

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link href={user ? "/dashboard" : "/"} className="text-base font-semibold text-ink">
            Event Scheduling
          </Link>
          {ready && user ? <span className="text-xs text-muted lg:hidden">{roleLabel[user.role]}</span> : null}
        </div>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1 text-sm">
          {!ready ? <span className="text-muted">Checking session...</span> : null}
          {ready && user ? (
            <>
              {navByRole[user.role].map((item) => (
                <Link key={item.href} href={item.href} className={linkClass(item.href)}>
                  {item.label}
                </Link>
              ))}
              <span className="mx-2 hidden h-5 w-px bg-line lg:block" aria-hidden />
              <Link href="/account" className={linkClass("/account")}>
                {user.name}
              </Link>
              <button type="button" onClick={() => void signOut()} className="rounded-md px-2.5 py-1.5 text-ink hover:bg-canvas">
                Sign out
              </button>
            </>
          ) : null}
          {ready && !user ? (
            <>
              <Link href="/login" className={linkClass("/login")}>
                Sign in
              </Link>
              <Link href="/register" className={linkClass("/register")}>
                Create account
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
