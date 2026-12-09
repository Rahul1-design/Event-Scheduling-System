"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card, SectionTitle } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/fields";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { useAuth } from "@/lib/auth";
import type { AuthUser } from "@/lib/types";
import { useAction } from "@/lib/useAction";

const roleNames = { ADMIN: "Administrator", VENUE_MANAGER: "Venue manager", EVENT_ORGANIZER: "Event organizer", ATTENDEE: "Attendee" } as const;

function ProfileForm({ user }: { user: AuthUser }) {
  const { request, updateUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [saved, setSaved] = useState(false);
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    void action.run(async () => {
      const { user: updated } = await request<{ user: AuthUser }>("/users/me", { method: "PATCH", body: { name, phone: phone.trim() || null } });
      updateUser({ ...user, ...updated });
      setSaved(true);
    });
  }

  return (
    <Card>
      <SectionTitle>Profile</SectionTitle>
      <p className="mb-4 text-sm text-muted">{user.email} - {roleNames[user.role]}</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="Name" name="name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Phone" name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        {action.error ? <ErrorState message={action.error} /> : null}
        {saved ? <p className="text-sm text-ok">Profile saved.</p> : null}
        <div><Button type="submit" pending={action.pending}>Save profile</Button></div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { request, logout } = useAuth();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action
      .run(() => request("/users/me/password", { method: "POST", body: { currentPassword: current, newPassword: next } }))
      .then(async (ok) => {
        if (!ok) return;
        // The server signs out every session after a password change.
        await logout().catch(() => undefined);
        router.push("/login");
      });
  }

  return (
    <Card>
      <SectionTitle>Change password</SectionTitle>
      <p className="mb-4 text-sm text-muted">You will be signed out everywhere and asked to sign in again.</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="Current password" name="current" type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <TextField label="New password" name="next" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} hint="At least 8 characters." />
        {action.error ? <ErrorState message={action.error} /> : null}
        <div><Button type="submit" pending={action.pending}>Change password</Button></div>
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
      <ProfileForm user={user} />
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
