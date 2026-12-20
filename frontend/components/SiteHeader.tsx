"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { EffectsControls } from "@/components/EffectsControls";
import { Icon, type IconName } from "@/components/Icon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { RoleName } from "@/lib/types";

type NavItem = { href: string; label: string; icon: IconName };

const navByRole: Record<RoleName, NavItem[]> = {
  ADMIN: [
    { href: "/dashboard", label: "Dashboard", icon: "layout-dashboard" },
    { href: "/events", label: "Events", icon: "calendar-days" },
    { href: "/venues", label: "Venues", icon: "building" },
  ],
  VENUE_MANAGER: [
    { href: "/dashboard", label: "Dashboard", icon: "layout-dashboard" },
    { href: "/venues", label: "Venues", icon: "building" },
    { href: "/events", label: "Events", icon: "calendar-days" },
    { href: "/verify", label: "Verify tickets", icon: "shield" },
  ],
  EVENT_ORGANIZER: [
    { href: "/dashboard", label: "Dashboard", icon: "layout-dashboard" },
    { href: "/events", label: "My events", icon: "calendar-days" },
    { href: "/venues", label: "Venues", icon: "building" },
    { href: "/verify", label: "Verify tickets", icon: "shield" },
  ],
  ATTENDEE: [
    { href: "/dashboard", label: "Dashboard", icon: "layout-dashboard" },
    { href: "/events", label: "Browse events", icon: "calendar-days" },
    { href: "/bookings", label: "My bookings", icon: "ticket" },
    { href: "/tickets", label: "My tickets", icon: "ticket" },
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

export function SiteHeader() {
  const { user, ready, logout } = useAuth();
  const { toast } = useToast();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMobileOpen(false);
      setMenuOpen(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen, mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  async function signOut() {
    await logout();
    setMobileOpen(false);
    setMenuOpen(false);
    toast("You have been signed out.", "info");
    router.push("/");
  }

  const navItems = user ? navByRole[user.role] : [];

  return (
    <>
      <header className="site-header">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href={user ? "/dashboard" : "/"}
            className="group flex shrink-0 items-center gap-2.5 font-display text-xl font-bold tracking-tight text-nav-text"
          >
            <span className="mark transition-transform duration-300 group-hover:rotate-6" aria-hidden />
            <span>
              Event<span className="text-frost max-[430px]:hidden"> Scheduling</span>
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {!ready ? (
              <span className="flex items-center gap-2 px-3 text-sm text-nav-muted">
                <Icon name="loader" className="h-4 w-4" />
                Checking session
              </span>
            ) : null}
            {ready && user
              ? navItems.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-white/10 text-nav-text"
                          : "text-nav-muted hover:bg-white/5 hover:text-nav-text"
                      }`}
                    >
                      <Icon name={item.icon} className="h-4 w-4" />
                      {item.label}
                      {active ? (
                        <span className="absolute inset-x-3 -bottom-[1.05rem] h-0.5 rounded-full bg-frost" aria-hidden />
                      ) : null}
                    </Link>
                  );
                })
              : null}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <EffectsControls />
            {ready && user ? (
              <div className="relative hidden lg:block" ref={menuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2.5 rounded-lg border border-white/15 bg-white/5 py-1.5 pr-2.5 pl-1.5 text-left transition-colors hover:border-white/30 hover:bg-white/10"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent/25 text-xs font-bold text-frost">
                    {initials(user.name)}
                  </span>
                  <span className="hidden xl:block">
                    <span className="block max-w-[8rem] truncate text-sm font-medium leading-4 text-nav-text">{user.name}</span>
                    <span className="block text-[0.7rem] leading-4 text-nav-muted">{roleLabel[user.role]}</span>
                  </span>
                  <Icon name="chevron-down" className={`h-4 w-4 text-nav-muted transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                </button>
                {menuOpen ? (
                  <div
                    role="menu"
                    className="animate-fade absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-surface p-1.5 text-ink shadow-xl"
                  >
                    <div className="border-b border-line px-3 py-2">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
                    <Link
                      role="menuitem"
                      href="/dashboard"
                      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-canvas"
                    >
                      <Icon name="layout-dashboard" className="h-4 w-4 text-muted" />
                      Dashboard
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account"
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-canvas"
                    >
                      <Icon name="user" className="h-4 w-4 text-muted" />
                      Account settings
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => void signOut()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger-soft"
                    >
                      <Icon name="log-out" className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {ready && !user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/login"
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    pathname === "/login" ? "bg-white/10 text-nav-text" : "text-nav-muted hover:bg-white/5 hover:text-nav-text"
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-contrast transition-colors hover:bg-primary-strong"
                >
                  Create account
                  <Icon name="arrow-right" className="h-4 w-4" />
                </Link>
              </div>
            ) : null}

            <button
              type="button"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-nav-text transition-colors hover:bg-white/10 lg:hidden"
            >
              <Icon name={mobileOpen ? "close" : "menu"} className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="modal-overlay absolute inset-0 bg-black/50 backdrop-blur-sm"
          />
          <aside className="drawer-panel absolute inset-y-0 right-0 flex w-[min(20rem,88vw)] flex-col border-l border-line bg-surface text-ink shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <span className="flex items-center gap-2.5 font-display text-lg font-bold">
                <span className="mark" aria-hidden />
                Event Scheduling
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-canvas"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {ready && user ? (
                <>
                  <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-sm font-bold text-accent-strong">
                      {initials(user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted">{roleLabel[user.role]}</p>
                    </div>
                  </div>
                  <nav aria-label="Mobile" className="flex flex-col gap-1">
                    {navItems.map((item) => {
                      const active = isActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                            active ? "bg-accent-soft text-accent-strong" : "text-body hover:bg-canvas hover:text-ink"
                          }`}
                        >
                          <Icon name={item.icon} className="h-[1.1rem] w-[1.1rem]" />
                          {item.label}
                        </Link>
                      );
                    })}
                    <Link
                      href="/account"
                      aria-current={pathname === "/account" ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        pathname === "/account" ? "bg-accent-soft text-accent-strong" : "text-body hover:bg-canvas hover:text-ink"
                      }`}
                    >
                      <Icon name="user" className="h-[1.1rem] w-[1.1rem]" />
                      Account settings
                    </Link>
                  </nav>
                </>
              ) : ready ? (
                <nav aria-label="Mobile" className="flex flex-col gap-2">
                  <Link
                    href="/login"
                    className="rounded-lg border border-line px-4 py-2.5 text-center text-sm font-semibold text-ink transition-colors hover:bg-canvas"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-contrast transition-colors hover:bg-primary-strong"
                  >
                    Create account
                  </Link>
                </nav>
              ) : null}
            </div>

            <div className="border-t border-line p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted">Appearance</span>
                <ThemeToggle variant="surface" />
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm text-muted">Falling effects</span>
                <EffectsControls variant="surface" />
              </div>
              {ready && user ? (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-danger/30 px-3 py-2 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
                >
                  <Icon name="log-out" className="h-4 w-4" />
                  Sign out
                </button>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
