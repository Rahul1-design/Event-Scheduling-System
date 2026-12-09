"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import type { RoleName } from "@/lib/types";

const navByRole: Record<RoleName, Array<{ href: string; label: string }>> = {
  ADMIN: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/users", label: "Users" },
    { href: "/events", label: "Events" },
    { href: "/venues", label: "Venues" },
  ],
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
  ADMIN: "Administrator",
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
    `border-b-[3px] px-1 py-1.5 transition-colors ${
      pathname === href || pathname.startsWith(`${href}/`)
        ? "border-[#a8c9ed] font-semibold text-[#a8c9ed]"
        : "border-transparent text-white hover:border-[#a8c9ed] hover:text-[#a8c9ed]"
    }`;

  return (
    <header className="site-header text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-white">
            <span className="mark" aria-hidden />
            Event Scheduling
          </Link>
          {ready && user ? <span className="text-xs text-white lg:hidden">{roleLabel[user.role]}</span> : null}
        </div>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.95rem]">
          {!ready ? <span className="text-white">Checking session...</span> : null}
          {ready && user ? (
            <>
              {navByRole[user.role].map((item) => (
                <Link key={item.href} href={item.href} className={linkClass(item.href)}>
                  {item.label}
                </Link>
              ))}
              <span className="mx-2 hidden h-5 w-px bg-white/25 lg:block" aria-hidden />
              <Link href="/account" className={linkClass("/account")}>
                {user.name}
              </Link>
                <button type="button" onClick={() => void signOut()} className="border-b-[3px] border-transparent px-1 py-1.5 text-white transition-colors hover:border-[#a8c9ed] hover:text-[#a8c9ed]">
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
