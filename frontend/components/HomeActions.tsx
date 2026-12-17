"use client";

import { useAuth } from "@/lib/auth";
import { Icon } from "./Icon";
import { LinkButton } from "./LinkButton";

export function HomeActions() {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row" aria-hidden>
        <div className="h-11 w-36 animate-pulse rounded-xl bg-line" />
        <div className="h-11 w-32 animate-pulse rounded-xl bg-line/70" />
      </div>
    );
  }
  if (user) {
    return (
      <LinkButton href="/dashboard" className="gap-2 self-start">
        Open your dashboard
        <Icon name="arrow-right" className="h-4 w-4" />
      </LinkButton>
    );
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <LinkButton href="/register" className="gap-2">
        Create free account
        <Icon name="arrow-right" className="h-4 w-4" />
      </LinkButton>
      <LinkButton href="/login" variant="secondary">
        Sign in
      </LinkButton>
    </div>
  );
}
