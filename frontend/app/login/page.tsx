"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { OAuthButtons } from "@/components/OAuthButtons";
import { OAuthError } from "@/components/OAuthError";
import { TextField } from "@/components/fields";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const { login, resendVerification } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "EMAIL_NOT_VERIFIED") {
        // The password was right but the email is not verified yet: send a fresh code and continue there.
        await resendVerification(email).catch(() => undefined);
        router.push(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
        return;
      }
      setError(caught instanceof ApiError ? caught.message : "Sign in failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to manage your events, venues and tickets."
      footer={
        <p>
          New here?{" "}
          <Link href="/register" className="font-semibold text-primary underline">
            Create an account
          </Link>
        </p>
      }
    >
      <OAuthError />
      <OAuthButtons mode="signin" />
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {error ? <ErrorState message={error} /> : null}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button className="cursor-pointer" type="submit" pending={pending}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
