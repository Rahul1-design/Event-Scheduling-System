"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { EffectsControls } from "@/components/EffectsControls";
import { Icon, type IconName } from "@/components/Icon";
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

function drawerLinkClass(active: boolean) {
  return `relative flex items-center gap-3 rounded-lg px-3 py-3 text-base transition-colors ${
    active
      ? "bg-canvas font-semibold text-ink before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-accent before:content-['']"
      : "font-medium text-body hover:bg-canvas hover:text-ink"
  }`;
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
        <div className="mx-auto flex h-[4.5rem] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href={user ? "/dashboard" : "/"}
            className="flex shrink-0 items-center rounded-lg"
          >
            <Image
              src="/Aangan.png"
              alt="Aangan"
              width={1728}
              height={576}
              sizes="144px"
              priority
              className="h-12 w-auto"
            />
          </Link>

          <nav
            aria-label="Main"
            className="hidden h-full items-stretch lg:flex"
          >
            {!ready ? (
              <span className="flex items-center gap-2 px-3 text-sm text-muted">
                <Icon name="loader" className="h-4 w-4 animate-spin" />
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
                      className={`relative flex h-full items-center gap-2 px-3.5 text-base font-medium transition-colors ${
                        active
                          ? "bg-canvas text-ink after:absolute after:inset-x-3.5 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-accent after:content-['']"
                          : "text-muted hover:bg-canvas/70 hover:text-ink"
                      }`}
                    >
                      <Icon name={item.icon} className="h-[1.1rem] w-[1.1rem]" />
                      {item.label}
                    </Link>
                  );
                })
              : null}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <EffectsControls />
            {ready && user ? (
              <div className="relative hidden lg:block" ref={menuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2.5 rounded-lg border border-line bg-canvas/60 py-1.5 pr-3 pl-1.5 text-left transition-colors hover:border-line-strong hover:bg-canvas"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-sm font-bold text-accent-strong">
                    {initials(user.name)}
                  </span>
                  <span className="hidden xl:block">
                    <span className="block max-w-[8rem] truncate text-sm font-medium leading-4 text-ink">{user.name}</span>
                    <span className="block text-sm leading-4 text-muted">{roleLabel[user.role]}</span>
                  </span>
                  <Icon name="chevron-down" className={`h-4 w-4 text-muted transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                </button>
                {menuOpen ? (
                  <div
                    role="menu"
                    className="animate-fade absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface p-2 text-ink shadow-lg"
                  >
                    <div className="border-b border-line px-3 py-2.5">
                      <p className="truncate text-base font-semibold">{user.name}</p>
                      <p className="truncate text-sm text-muted">{user.email}</p>
                    </div>
                    <Link
                      role="menuitem"
                      href="/dashboard"
                      className="mt-1.5 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-base transition-colors hover:bg-canvas"
                    >
                      <Icon name="layout-dashboard" className="h-4 w-4 text-muted" />
                      Dashboard
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-base transition-colors hover:bg-canvas"
                    >
                      <Icon name="user" className="h-4 w-4 text-muted" />
                      Account settings
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => void signOut()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-base text-danger transition-colors hover:bg-danger-soft"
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
                  className={`rounded-lg px-3.5 py-2 text-base font-medium transition-colors ${
                    pathname === "/login" ? "bg-canvas text-ink" : "text-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-base font-semibold text-primary-contrast transition-colors hover:bg-primary-strong"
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
              aria-controls="mobile-navigation"
              onClick={() => setMobileOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-canvas/60 text-ink transition-colors hover:border-line-strong hover:bg-canvas lg:hidden"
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
            className="modal-overlay absolute inset-0 bg-nav/40"
          />
          <aside
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="drawer-panel absolute inset-y-0 right-0 flex w-[min(22rem,90vw)] flex-col border-l border-line bg-surface text-ink shadow-xl"
          >
            <div className="flex h-[4.5rem] items-center justify-between border-b border-line px-5">
              <span className="flex items-center">
                <Image
                  src="/Aangan.png"
                  alt="Aangan"
                  width={1728}
                  height={576}
                  sizes="132px"
                  className="h-11 w-auto"
                />
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-canvas"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {ready && user ? (
                <>
                  <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-base font-bold text-accent-strong">
                      {initials(user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold">{user.name}</p>
                      <p className="truncate text-sm text-muted">{roleLabel[user.role]}</p>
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
                          className={drawerLinkClass(active)}
                        >
                          <Icon
                            name={item.icon}
                            className={`h-[1.1rem] w-[1.1rem] shrink-0 ${active ? "text-accent-strong" : "text-muted"}`}
                          />
                          {item.label}
                        </Link>
                      );
                    })}
                    <div className="mt-2 border-t border-line pt-2">
                      <Link
                        href="/account"
                        aria-current={pathname === "/account" ? "page" : undefined}
                        className={drawerLinkClass(pathname === "/account")}
                      >
                        <Icon
                          name="user"
                          className={`h-[1.1rem] w-[1.1rem] shrink-0 ${pathname === "/account" ? "text-accent-strong" : "text-muted"}`}
                        />
                        Account settings
                      </Link>
                    </div>
                  </nav>
                </>
              ) : ready ? (
                <nav aria-label="Mobile" className="flex flex-col gap-2">
                  <Link
                    href="/login"
                    className={drawerLinkClass(pathname === "/login")}
                  >
                    <Icon name="user" className="h-[1.1rem] w-[1.1rem] text-muted" />
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-center text-base font-semibold text-primary-contrast transition-colors hover:bg-primary-strong"
                  >
                    Create account
                    <Icon name="arrow-right" className="h-4 w-4" />
                  </Link>
                </nav>
              ) : null}
            </div>

            <div className="border-t border-line p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted">Snowfall</span>
                <EffectsControls variant="surface" />
              </div>
              {ready && user ? (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-danger/30 px-3 py-2.5 text-base font-semibold text-danger transition-colors hover:bg-danger-soft"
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
