/**
 * Decides what to do when someone arrives from Google. Pure logic: no
 * database, no network. The service does the database work this tells it to.
 */
export type SelfServiceRole = "EVENT_ORGANIZER" | "ATTENDEE" | "VENUE_MANAGER";

export interface KnownUser {
  id: string;
  isActive: boolean;
  /** Null means the person never proved they own this email. */
  emailVerifiedAt: Date | null;
}

export interface DecisionInput {
  /** Did Google confirm that this person owns the email? */
  googleEmailVerified: boolean;
  /** The user already linked to this exact Google account, if any. */
  linkedUser: KnownUser | null;
  /** A user that already uses the same email (from a password sign-up), if any. */
  emailUser: KnownUser | null;
  /** The role chosen on the register page. Missing when signing in from the login page. */
  role: SelfServiceRole | undefined;
}

export type RejectReason = "GOOGLE_EMAIL_UNVERIFIED" | "ACCOUNT_DISABLED" | "NO_ACCOUNT";

export type Decision =
  | { action: "SIGN_IN"; userId: string }
  /** Same email, already verified: connect Google to the existing account. */
  | { action: "LINK"; userId: string }
  /**
   * Same email but never verified. Someone may have signed up with this email
   * (and a password) pretending to be the owner. Connect Google, then delete
   * that password so the pretender loses access.
   */
  | { action: "LINK_AND_RESET_PASSWORD"; userId: string }
  | { action: "CREATE"; role: SelfServiceRole }
  | { action: "REJECT"; reason: RejectReason };

export function decideGoogleSignIn(input: DecisionInput): Decision {
  if (!input.googleEmailVerified) {
    return { action: "REJECT", reason: "GOOGLE_EMAIL_UNVERIFIED" };
  }

  if (input.linkedUser) {
    return input.linkedUser.isActive
      ? { action: "SIGN_IN", userId: input.linkedUser.id }
      : { action: "REJECT", reason: "ACCOUNT_DISABLED" };
  }

  if (input.emailUser) {
    if (!input.emailUser.isActive) {
      return { action: "REJECT", reason: "ACCOUNT_DISABLED" };
    }
    return input.emailUser.emailVerifiedAt
      ? { action: "LINK", userId: input.emailUser.id }
      : { action: "LINK_AND_RESET_PASSWORD", userId: input.emailUser.id };
  }

  if (!input.role) {
    return { action: "REJECT", reason: "NO_ACCOUNT" };
  }
  return { action: "CREATE", role: input.role };
}
