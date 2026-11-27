"use client";

import { useAuth } from "@/lib/auth";
import { LinkButton } from "./LinkButton";

export function HomeActions() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="h-11" aria-hidden />;
  if (user) return <LinkButton href="/dashboard" className="self-start">Open your dashboard</LinkButton>;
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <LinkButton href="/login">Sign in</LinkButton>
      <LinkButton href="/register" variant="secondary">Create account</LinkButton>
    </div>
  );
}
