"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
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
  const [role, setRole] = useState<Extract<RoleName, "EVENT_ORGANIZER" | "ATTENDEE">>("ATTENDEE");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await register({ name, email, password, role });
      router.push("/dashboard");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Registration failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <PageHeader
        title="Create account"
        description="Choose whether you will organize events or book seats. Venue manager accounts are created by the system administrator."
      />
      <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-6">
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
          </select>
        </label>
        <Button type="submit" pending={pending}>
          Create account
        </Button>
      </form>
    </div>
  );
}
