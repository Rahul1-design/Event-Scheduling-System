import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { toAuthUser, type RoleName } from "../lib/authUser";
import { AppError } from "../lib/errors";
import { prisma } from "../lib/prisma";

type AccessPayload = jwt.JwtPayload & {
  sub?: string;
  role?: RoleName;
};

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication is required"));
    return;
  }

  let payload: AccessPayload;
  try {
    payload = jwt.verify(header.slice("Bearer ".length), env.JWT_ACCESS_SECRET) as AccessPayload;
  } catch {
    next(new AppError(401, "UNAUTHORIZED", "Authentication is required"));
    return;
  }

  if (!payload.sub) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication is required"));
    return;
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication is required"));
      return;
    }
    req.user = toAuthUser(user);
    next();
  } catch (error) {
    next(error);
  }
}
