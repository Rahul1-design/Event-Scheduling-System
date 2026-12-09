export const roles = ["ADMIN", "VENUE_MANAGER", "EVENT_ORGANIZER", "ATTENDEE"] as const;

export type RoleName = (typeof roles)[number];

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  phone: string | null;
  isActive: boolean;
};

export function toAuthUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    isActive: user.isActive,
  };
}
