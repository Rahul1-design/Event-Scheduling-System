"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCountdown } from "@/lib/useCountdown";

const RESEND_WAIT_SECONDS = 60;

export function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const { verifyEmail, resendVerification } = useAuth();

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    params.get("sent") === "0" ? "We could not send the email yet. Press the button below to get a new code." : "",
  );
  const [pending, setPending] = useState(false);
  const { seconds, start } = useCountdown(params.get("sent") === "1" ? RESEND_WAIT_SECONDS : 0);

  async function submit(digits: string) {
    setPending(true);
    setError("");
    try {
      await verifyEmail(email, digits);
      router.push("/dashboard");
    } catch (caught) {
      if (caught instanceof ApiError) {
        const left = (caught.details as { attemptsLeft?: number } | undefined)?.attemptsLeft;
        setError(left === undefined ? caught.message : `${caught.message} ${left} attempts left.`);
      } else {
        setError("Could not verify the code. Try again.");
      }
      setCode("");
    } finally {
      setPending(false);
    }
  }

  function onChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    // Submit as soon as the sixth digit is typed or pasted.
    if (digits.length === 6) void submit(digits);
  }

  async function resend() {
    setError("");
    setNotice("");
    try {
      await resendVerification(email);
      start(RESEND_WAIT_SECONDS);
      setCode("");
      setNotice("A new code is on its way. Check your inbox and your spam folder.");
    } catch {
      setError("Could not request a new code. Try again in a moment.");
    }
  }

  if (!email) {
    return (
      <AuthShell
        title="Verify your email"
        description="We could not tell which account to verify."
        footer={
          <p>
            <Link href="/register" className="font-semibold text-primary underline">
              Create an account
            </Link>{" "}
            or{" "}
            <Link href="/login" className="font-semibold text-primary underline">
              sign in
            </Link>
            .
          </p>
        }
      >
        <p className="text-muted">Open this page from the link shown right after you register or sign in.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Check your email"
      description={`We sent a 6-digit code to ${email}. It expires in 10 minutes.`}
      footer={
        <p>
          Wrong address?{" "}
          <Link href="/register" className="font-semibold text-primary underline">
            Start again
          </Link>
        </p>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <ErrorState message={error} /> : null}
        {notice ? (
          <p role="status" className="rounded-lg border border-line bg-white/70 px-3 py-2 text-sm text-body">
            {notice}
          </p>
        ) : null}
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink" htmlFor="code">
          Verification code
          <input
            id="code"
            name="code"
            value={code}
            onChange={(event) => onChange(event.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            autoFocus
            disabled={pending}
            placeholder="000000"
            className="h-14 rounded-lg border border-line bg-white px-3 text-center text-2xl font-semibold tracking-[0.5em] text-ink placeholder:text-line focus:border-primary disabled:opacity-60"
          />
        </label>
        <Button pending={pending} disabled={code.length !== 6} onClick={() => void submit(code)}>
          Verify and continue
        </Button>
        <Button variant="secondary" disabled={seconds > 0 || pending} onClick={() => void resend()}>
          {seconds > 0 ? `Resend code in ${seconds}s` : "Send me a new code"}
        </Button>
      </div>
    </AuthShell>
  );
}
