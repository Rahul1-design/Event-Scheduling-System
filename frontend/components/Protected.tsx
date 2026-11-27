"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import type { RoleName } from "@/lib/types";
import { EmptyState } from "./EmptyState";
import { LinkButton } from "./LinkButton";
import { LoadingState } from "./LoadingState";

type ProtectedProps = { roles?: RoleName[]; children: ReactNode };

/** Shows the page only to signed-in users, optionally limited to some roles. */
export function Protected({ roles, children }: ProtectedProps) {
  const { user, ready } = useAuth();

  if (!ready) return <LoadingState label="Checking your session" />;

  if (!user) {
    return (
      <EmptyState
        title="Sign in to continue"
        description="This page is only available to signed-in users."
        action={<LinkButton href="/login">Sign in</LinkButton>}
      />
    );
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <EmptyState
        title="You do not have access to this page"
        description="Your account type cannot use this part of the system."
        action={<LinkButton href="/dashboard" variant="secondary">Back to dashboard</LinkButton>}
      />
    );
  }

  return <>{children}</>;
}
