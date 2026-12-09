import bcrypt from "bcrypt";
import type { Prisma } from "@prisma/client";
import type { AuthUser } from "../../lib/authUser";
import { AppError, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { ChangePasswordInput, ListUsersQuery, UpdateProfileInput } from "./schemas";

const publicUser = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export async function updateProfile(user: AuthUser, input: UpdateProfileInput) {
  return prisma.user.update({ where: { id: user.id }, data: input, select: publicUser });
}

export async function changePassword(user: AuthUser, input: ChangePasswordInput): Promise<void> {
  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (!record) throw notFound("User");

  const matches = await bcrypt.compare(input.currentPassword, record.passwordHash);
  if (!matches) {
    throw new AppError(400, "INVALID_PASSWORD", "The current password is incorrect");
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    // Sign out every other session after a password change.
    prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
}

export async function listUsers(query: ListUsersQuery) {
  const where: Prisma.UserWhereInput = {};
  if (query.role) where.role = query.role;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { email: { contains: query.search, mode: "insensitive" } },
    ];
  }
  return prisma.user.findMany({ where, select: publicUser, orderBy: { createdAt: "desc" }, take: 200 });
}

export async function setUserStatus(admin: AuthUser, id: string, isActive: boolean) {
  if (admin.id === id) {
    throw new AppError(409, "INVALID_STATE", "You cannot change your own account status");
  }
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw notFound("User");

  if (!isActive && target.role === "ADMIN") {
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", isActive: true } });
    if (activeAdmins <= 1) {
      throw new AppError(409, "LAST_ADMIN", "At least one active admin must remain");
    }
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { isActive }, select: publicUser }),
    ...(isActive
      ? []
      : [prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } })]),
    prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: isActive ? "user.activated" : "user.deactivated",
        targetType: "user",
        targetId: id,
        details: { isActive },
      },
    }),
  ]);
  return updated;
}

/** Recent account-management actions, newest first, for the admin view. */
export async function listAuditLogs() {
  return prisma.auditLog.findMany({
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
