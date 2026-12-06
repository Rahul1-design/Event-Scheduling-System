"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SelectField, TextField } from "@/components/fields";
import { PageHeader } from "@/components/PageHeader";
import { Protected } from "@/components/Protected";
import { Query } from "@/components/Query";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import type { ManagedUser } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useQuery } from "@/lib/useQuery";

const roleNames = { VENUE_MANAGER: "Venue manager", EVENT_ORGANIZER: "Event organizer", ATTENDEE: "Attendee" } as const;

function UsersContent() {
  const { user: me, request } = useAuth();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (role) params.set("role", role);
  const query = useQuery<{ users: ManagedUser[] }>(`/users${params.size ? `?${params}` : ""}`);
  const action = useAction();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Users" description="Venue managers can deactivate accounts. Deactivated users are signed out and cannot sign in." />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Search name or email" name="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <SelectField label="Role" name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          {Object.entries(roleNames).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </SelectField>
      </div>
      {action.error ? <ErrorState message={action.error} /> : null}
      <Query query={query}>
        {({ users }) =>
          users.length === 0 ? (
            <EmptyState title="No users match" description="Try a different search or role." />
          ) : (
            <div className="overflow-x-auto rounded-md border border-line bg-surface">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="border-b border-line text-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Name</th>
                    <th className="px-4 py-2 font-medium">Role</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2">{u.name}<span className="block text-xs text-muted">{u.email}</span></td>
                      <td className="px-4 py-2">{roleNames[u.role]}</td>
                      <td className="px-4 py-2"><StatusBadge status={u.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                      <td className="px-4 py-2 text-right">
                        {u.id !== me?.id ? (
                          <Button size="sm" variant={u.isActive ? "danger" : "secondary"} disabled={action.pending} onClick={() => void action.run(() => request(`/users/${u.id}/status`, { method: "PATCH", body: { isActive: !u.isActive } })).then((ok) => ok && query.reload())}>
                            {u.isActive ? "Deactivate" : "Activate"}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted">You</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Query>
    </div>
  );
}

export default function UsersPage() {
  return (
    <Protected roles={["VENUE_MANAGER"]}>
      <UsersContent />
    </Protected>
  );
}
