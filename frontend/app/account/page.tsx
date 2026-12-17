"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { PasswordField, TextField } from "@/components/fields";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { AuthUser } from "@/lib/types";
import { useAction } from "@/lib/useAction";

const roleNames = { ADMIN: "Administrator", VENUE_MANAGER: "Venue manager", EVENT_ORGANIZER: "Event organizer", ATTENDEE: "Attendee" } as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function ProfileForm({ user }: { user: AuthUser }) {
  const { request, updateUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      const { user: updated } = await request<{ user: AuthUser }>("/users/me", { method: "PATCH", body: { name, phone: phone.trim() || null } });
      updateUser({ ...user, ...updated });
    }, "Could not save your profile", "Profile saved.");
  }

  return (
    <Card>
      <SectionTitle>Profile</SectionTitle>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="Name" name="name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
        <TextField label="Phone" name="phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" />
        <TextField label="Email" name="email" value={user.email} disabled hint="Email cannot be changed here." />
        {action.error ? <ErrorState message={action.error} /> : null}
        <div>
          <Button type="submit" pending={action.pending}>
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { request, logout } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action
      .run(() => request("/users/me/password", { method: "POST", body: { currentPassword: current, newPassword: next } }))
      .then(async (ok) => {
        if (!ok) return;
        toast("Password changed. Sign in again with your new password.", "success");
        // The server signs out every session after a password change.
        await logout().catch(() => undefined);
        router.push("/login");
      });
  }

  return (
    <Card>
      <SectionTitle>Change password</SectionTitle>
      <p className="mb-4 text-sm leading-6 text-muted">You will be signed out everywhere and asked to sign in again.</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <PasswordField label="Current password" name="current" required autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
        <PasswordField label="New password" name="next" required minLength={8} maxLength={72} autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} hint="At least 8 characters." />
        {action.error ? <ErrorState message={action.error} /> : null}
        <div>
          <Button type="submit" pending={action.pending}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AccountContent() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <PageHeader title="Account" description="Update your details and keep your account secure." />
      <Card className="flex flex-wrap items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent-strong font-display text-lg font-bold text-primary-contrast shadow-lg shadow-primary/20">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg leading-tight font-bold tracking-tight text-ink">{user.name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
        <StatusBadge status={user.role} label={roleNames[user.role]} />
      </Card>
      <ProfileForm key={`${user.name}-${user.phone ?? ""}`} user={user} />
      <PasswordForm />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Protected>
      <AccountContent />
    </Protected>
  );
}
