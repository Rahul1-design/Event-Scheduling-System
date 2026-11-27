import type { NextFunction, Request, Response } from "express";
import type { RoleName } from "../lib/authUser";
import { AppError } from "../lib/errors";

export function authorize(...roles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication is required"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, "FORBIDDEN", "You do not have access to this resource"));
      return;
    }
    next();
  };
}
