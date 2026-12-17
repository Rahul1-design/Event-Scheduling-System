import type { Request, Response } from "express";
import { asyncHandler } from "../../middleware/asyncHandler";
import { clearRefreshCookie, refreshCookieName, setRefreshCookie } from "./cookies";
import * as authService from "./service";
import { resendVerification as resendVerificationCode } from "./verification.service";

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body);
  res.status(201).json({ status: "VERIFICATION_REQUIRED", ...result });
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.verifyEmailAndSignIn(req.body);
  setRefreshCookie(res, session.refreshToken);
  res.status(200).json({ user: session.user, accessToken: session.accessToken });
});

export const resendVerification = asyncHandler(async (req: Request, res: Response) => {
  await resendVerificationCode(req.body.email);
  res.status(202).json({ message: "If this account needs verification, a new code has been sent." });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.login(req.body);
  setRefreshCookie(res, session.refreshToken);
  res.status(200).json({ user: session.user, accessToken: session.accessToken });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.refresh(req.cookies?.[refreshCookieName]);
  setRefreshCookie(res, session.refreshToken);
  res.status(200).json({ user: session.user, accessToken: session.accessToken });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.cookies?.[refreshCookieName]);
  clearRefreshCookie(res);
  res.status(204).send();
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({ user: req.user });
});
