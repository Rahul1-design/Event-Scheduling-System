import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors";
import type { Capability } from "../policy/permissions";
import { hasCapability } from "../policy/policy";

/**
 * Route guard for capabilities that do not depend on a specific resource.
 * Resource-scoped actions still run a full ownership check in the service via
 * assertCan so a request can never bypass ownership by hitting a route directly.
 */
export function requirePermission(capability: Capability) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication is required"));
      return;
    }
    if (!hasCapability(req.user, capability)) {
      next(new AppError(403, "FORBIDDEN", "You do not have permission to do this"));
      return;
    }
    next();
  };
}
