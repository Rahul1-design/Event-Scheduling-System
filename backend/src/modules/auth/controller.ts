import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env";
import { asyncHandler } from "../../middleware/asyncHandler";
import * as authService from "./service";

const refreshCookie = "refreshToken";

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  };
}

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(refreshCookie, token, cookieOptions());
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(refreshCookie, cookieOptions());
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.register(req.body);
  setRefreshCookie(res, session.refreshToken);
  res.status(201).json({ user: session.user, accessToken: session.accessToken });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.login(req.body);
  setRefreshCookie(res, session.refreshToken);
  res.status(200).json({ user: session.user, accessToken: session.accessToken });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.refresh(req.cookies?.[refreshCookie]);
  setRefreshCookie(res, session.refreshToken);
  res.status(200).json({ user: session.user, accessToken: session.accessToken });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.cookies?.[refreshCookie]);
  clearRefreshCookie(res);
  res.status(204).send();
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({ user: req.user });
});
