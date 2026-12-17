import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { toAuthUser, type AuthUser, type RoleName } from "../../lib/authUser";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createRefreshToken, hashToken, refreshExpiry } from "../../lib/tokens";
import type { LoginInput, RegisterInput, VerifyEmailInput } from "./schemas";
import { issueVerificationCode, verifyEmail } from "./verification.service";

const selfServiceRoles: RoleName[] = ["EVENT_ORGANIZER", "ATTENDEE", "VENUE_MANAGER"];

export type IssuedSession = {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
};

function signAccessToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_SECONDS,
  });
}

export async function issueSession(user: AuthUser): Promise<IssuedSession> {
  const refreshToken = createRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiry(env.JWT_REFRESH_EXPIRES_DAYS),
    },
  });
  return {
    user,
    accessToken: signAccessToken(user),
    refreshToken,
  };
}

export type RegisterResult = {
  email: string;
  /** False when the email could not be sent. The user can ask for another code. */
  emailSent: boolean;
};

export async function register(input: RegisterInput): Promise<RegisterResult> {
  if (!selfServiceRoles.includes(input.role)) {
    throw new AppError(403, "FORBIDDEN", "This role cannot be self-registered");
  }

  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      phone: input.phone,
    },
  });

  // No session yet: the account only works after the email is verified.
  const emailSent = await issueVerificationCode(user);
  return { email: user.email, emailSent };
}

export async function verifyEmailAndSignIn(input: VerifyEmailInput): Promise<IssuedSession> {
  const user = await verifyEmail(input);
  return issueSession(toAuthUser(user));
}

export async function login(input: LoginInput): Promise<IssuedSession> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordMatches = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !user.isActive || !passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  // Checked after the password, so only the real owner learns the account is unverified.
  if (!user.emailVerifiedAt) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Please verify your email before signing in", {
      email: user.email,
    });
  }
  return issueSession(toAuthUser(user));
}

export async function refresh(refreshToken: string | undefined): Promise<IssuedSession> {
  if (!refreshToken) {
    throw new AppError(401, "UNAUTHORIZED", "Refresh token is required");
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: true },
  });

  if (!stored) {
    throw new AppError(401, "UNAUTHORIZED", "Refresh token is required");
  }

  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, "UNAUTHORIZED", "Refresh token is no longer valid");
  }

  if (stored.expiresAt.getTime() <= Date.now() || !stored.user.isActive) {
    throw new AppError(401, "UNAUTHORIZED", "Refresh token is no longer valid");
  }

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  return issueSession(toAuthUser(stored.user));
}

export async function logout(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) {
    return;
  }
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
