"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ErrorState } from "./ErrorState";

const messages: Record<string, string> = {
  google_denied: "Google sign-in was cancelled.",
  google_failed: "Google sign-in did not work. Please try again.",
  google_email_unverified: "Google says this email address is not verified, so we cannot use it.",
  google_no_account:
    "No account uses that Google email yet. Go to Create account, choose your role, then use Sign up with Google.",
  account_disabled: "This account has been deactivated.",
};

function OAuthErrorMessage() {
  const code = useSearchParams().get("error");
  const message = code ? messages[code] : undefined;
  return message ? <ErrorState message={message} /> : null;
}

// useSearchParams() needs a Suspense boundary in this version of Next.js.
export function OAuthError() {
  return (
    <Suspense fallback={null}>
      <OAuthErrorMessage />
    </Suspense>
  );
}
