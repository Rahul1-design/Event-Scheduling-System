import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { env } from "../../../config/env";
import { toAuthUser } from "../../../lib/authUser";
import { prisma } from "../../../lib/prisma";
import { issueSession, type IssuedSession } from "../service";
import type { GoogleConfig, GoogleProfile } from "./googleClient";
import { decideGoogleSignIn, type KnownUser, type RejectReason, type SelfServiceRole } from "./signInDecision";

/** Thrown for expected problems. The controller turns `code` into a message on the login page. */
export class OAuthSignInError extends Error {
  constructor(readonly code: "google_email_unverified" | "account_disabled" | "google_no_account") {
    super(code);
    this.name = "OAuthSignInError";
  }
}

const rejectionCodes: Record<RejectReason, OAuthSignInError["code"]> = {
  GOOGLE_EMAIL_UNVERIFIED: "google_email_unverified",
  ACCOUNT_DISABLED: "account_disabled",
  NO_ACCOUNT: "google_no_account",
};

/** Returns the Google settings, or null when Google sign-in is not set up. */
export function getGoogleConfig(): GoogleConfig | null {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  return {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI,
  };
}

const summarize = (user: { id: string; isActive: boolean; emailVerifiedAt: Date | null } | null): KnownUser | null =>
  user ? { id: user.id, isActive: user.isActive, emailVerifiedAt: user.emailVerifiedAt } : null;

/** A password nobody knows. Google accounts have no password of their own. */
async function unusablePasswordHash(): Promise<string> {
  return bcrypt.hash(randomBytes(32).toString("hex"), 10);
}

function displayName(profile: GoogleProfile): string {
  const name = profile.name.trim() || profile.email.split("@")[0];
  return name.slice(0, 80).padEnd(2, "_");
}

export async function signInWithGoogle(
  profile: GoogleProfile,
  role: SelfServiceRole | undefined,
): Promise<IssuedSession> {
  const link = await prisma.oAuthAccount.findUnique({
    where: { provider_providerAccountId: { provider: "GOOGLE", providerAccountId: profile.sub } },
    include: { user: true },
  });
  const emailUser = link ? null : await prisma.user.findUnique({ where: { email: profile.email } });

  const decision = decideGoogleSignIn({
    googleEmailVerified: profile.emailVerified,
    linkedUser: summarize(link?.user ?? null),
    emailUser: summarize(emailUser),
    role,
  });

  switch (decision.action) {
    case "REJECT":
      throw new OAuthSignInError(rejectionCodes[decision.reason]);

    case "SIGN_IN":
      return issueSession(toAuthUser(link!.user));

    case "LINK": {
      await prisma.oAuthAccount.create({
        data: { userId: decision.userId, provider: "GOOGLE", providerAccountId: profile.sub },
      });
      return issueSession(toAuthUser(emailUser!));
    }

    case "LINK_AND_RESET_PASSWORD": {
      const passwordHash = await unusablePasswordHash();
      const [user] = await prisma.$transaction([
        prisma.user.update({
          where: { id: decision.userId },
          data: { passwordHash, emailVerifiedAt: new Date() },
        }),
        prisma.oAuthAccount.create({
          data: { userId: decision.userId, provider: "GOOGLE", providerAccountId: profile.sub },
        }),
        prisma.emailVerification.deleteMany({ where: { userId: decision.userId } }),
        prisma.refreshToken.updateMany({
          where: { userId: decision.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      return issueSession(toAuthUser(user));
    }

    case "CREATE": {
      const user = await prisma.user.create({
        data: {
          name: displayName(profile),
          email: profile.email,
          passwordHash: await unusablePasswordHash(),
          role: decision.role,
          emailVerifiedAt: new Date(),
          oauthAccounts: { create: { provider: "GOOGLE", providerAccountId: profile.sub } },
        },
      });
      return issueSession(toAuthUser(user));
    }
  }
}
