"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { OAuthButtons } from "@/components/OAuthButtons";
import { TextField } from "@/components/fields";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { RoleName } from "@/lib/types";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Extract<RoleName, "EVENT_ORGANIZER" | "ATTENDEE" | "VENUE_MANAGER">>("ATTENDEE");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await register({ name, email, password, role });
      const sent = result.emailSent ? "1" : "0";
      router.push(`/verify-email?email=${encodeURIComponent(result.email)}&sent=${sent}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Registration failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      description="Choose whether you will manage a venue, organize events or book seats."
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {error ? <ErrorState message={error} /> : null}
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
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
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <label className="flex flex-col gap-1.5 text-sm text-[#263b56]" htmlFor="role">
          <span className="font-medium">Role</span>
          <select
            id="role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as typeof role)}
            className="h-11 rounded-lg border border-[#dce5f0] bg-white px-3 text-[#192b45] transition-colors focus:border-[#6b9fe8] focus:ring-2 focus:ring-[#6b9fe8]/30"
          >
            <option value="ATTENDEE">Attendee</option>
            <option value="EVENT_ORGANIZER">Event organizer</option>
            <option value="VENUE_MANAGER">Venue manager</option>
          </select>
        </label>
        <Button type="submit" pending={pending}>
          Create account
        </Button>
      </form>
      <OAuthButtons mode="signup" role={role} />
    </AuthShell>
  );
}
