import { env } from "../../config/env";
import { AppError } from "../../lib/errors";
import { mailer } from "../../lib/mailer";
import { prisma } from "../../lib/prisma";
import { CODE_TTL_MS, MAX_ATTEMPTS, codesMatch, generateCode, hashCode } from "../../lib/verificationCode";
import { verificationEmail } from "./emailTemplates";
import { evaluateAttempt, resendWaitMs } from "./verificationRules";

interface Recipient {
  id: string;
  name: string;
  email: string;
}

/**
 * Creates a fresh code (replacing any older one, so only one is ever valid)
 * and emails it. Returns false if the email could not be sent; the code is
 * still stored, and the user can ask for another one.
 */
export async function issueVerificationCode(user: Recipient): Promise<boolean> {
  const code = generateCode();
  const now = new Date();
  const data = {
    codeHash: hashCode(code, env.EMAIL_CODE_SECRET),
    expiresAt: new Date(now.getTime() + CODE_TTL_MS),
    attempts: 0,
    lastSentAt: now,
  };

  await prisma.emailVerification.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  });

  try {
    await mailer.send({ to: user.email, ...verificationEmail(user.name, code) });
    return true;
  } catch (error) {
    console.error("Could not send verification email", error);
    return false;
  }
}

/** Checks a submitted code. Returns the user once their email is verified. */
export async function verifyEmail(input: { email: string; code: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { emailVerification: true },
  });

  const invalid = new AppError(400, "INVALID_CODE", "That code is not correct. Check it and try again.");
  if (!user || !user.isActive) throw invalid;
  if (user.emailVerifiedAt) {
    throw new AppError(409, "ALREADY_VERIFIED", "This email is already verified. Please sign in.");
  }

  const record = user.emailVerification;
  if (!record) {
    throw new AppError(400, "CODE_EXPIRED", "This code has expired. Request a new one.");
  }

  const outcome = evaluateAttempt({
    now: Date.now(),
    expiresAt: record.expiresAt.getTime(),
    attempts: record.attempts,
    codeMatches: codesMatch(input.code, record.codeHash, env.EMAIL_CODE_SECRET),
  });

  switch (outcome) {
    case "TOO_MANY_ATTEMPTS":
      throw new AppError(429, "TOO_MANY_ATTEMPTS", "Too many wrong codes. Request a new code to try again.");
    case "EXPIRED":
      throw new AppError(400, "CODE_EXPIRED", "This code has expired. Request a new one.");
    case "WRONG_CODE": {
      const updated = await prisma.emailVerification.update({
        where: { userId: user.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AppError(400, "INVALID_CODE", "That code is not correct. Check it and try again.", {
        attemptsLeft: Math.max(0, MAX_ATTEMPTS - updated.attempts),
      });
    }
    case "VERIFIED": {
      const [verified] = await prisma.$transaction([
        prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } }),
        prisma.emailVerification.delete({ where: { userId: user.id } }),
      ]);
      return verified;
    }
  }
}

/**
 * Sends a new code. It never tells the caller whether the email exists or
 * whether it was too soon, so it cannot be used to discover registered emails.
 * The screen enforces the 60 second wait for honest users.
 */
export async function resendVerification(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, include: { emailVerification: true } });
  if (!user || !user.isActive || user.emailVerifiedAt) return;

  const wait = resendWaitMs(user.emailVerification?.lastSentAt.getTime() ?? null, Date.now());
  if (wait > 0) return;

  await issueVerificationCode(user);
}
