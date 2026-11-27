import type { Request } from "express";
import type { AuthUser } from "./authUser";
import { AppError } from "./errors";

/** The authenticated user. Only call this on routes behind `authenticate`. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication is required");
  }
  return req.user;
}
