"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { OAuthButtons } from "@/components/OAuthButtons";
import { PasswordField, TextField } from "@/components/fields";
import { Icon, type IconName } from "@/components/Icon";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { RoleName } from "@/lib/types";

type PublicRole = Extract<RoleName, "EVENT_ORGANIZER" | "ATTENDEE" | "VENUE_MANAGER">;

const roleOptions: Array<{ value: PublicRole; label: string; description: string; icon: IconName }> = [
  { value: "ATTENDEE", label: "Attendee", description: "Book seats and keep tickets", icon: "ticket" },
  { value: "EVENT_ORGANIZER", label: "Organizer", description: "Schedule and manage events", icon: "calendar-days" },
  { value: "VENUE_MANAGER", label: "Venue manager", description: "Publish venues and approve", icon: "building" },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<PublicRole>("ATTENDEE");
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
          <Link href="/login" className="font-semibold text-accent-strong underline underline-offset-2 transition-colors hover:text-primary">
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
          placeholder="Your full name"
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
          placeholder="you@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-ink">Role</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {roleOptions.map((option) => {
              const active = role === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRole(option.value)}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all duration-200 ${
                    active
                      ? "border-primary bg-accent-soft shadow-[0_0_0_3px] shadow-primary/15"
                      : "border-line bg-surface hover:border-accent hover:bg-canvas"
                  }`}
                >
                  <span className="flex w-full items-center justify-between">
                    <Icon name={option.icon} className={`h-4 w-4 ${active ? "text-accent-strong" : "text-muted"}`} />
                    {active ? <Icon name="check-circle" className="h-4 w-4 text-accent-strong" /> : null}
                  </span>
                  <span className={`text-sm font-semibold ${active ? "text-accent-strong" : "text-ink"}`}>{option.label}</span>
                  <span className="text-[0.7rem] leading-4 text-muted">{option.description}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <Button className="mt-1 w-full" type="submit" pending={pending}>
          Create account
        </Button>
      </form>
      <OAuthButtons mode="signup" role={role} />
    </AuthShell>
  );
}
