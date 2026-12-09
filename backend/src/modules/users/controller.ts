import type { Request, Response } from "express";
import { currentUser } from "../../lib/requestUser";
import { parseQuery } from "../../lib/schemas";
import { asyncHandler } from "../../middleware/asyncHandler";
import { listUsersQuery } from "./schemas";
import * as userService from "./service";

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  res.json({ user: await userService.updateProfile(currentUser(req), req.body) });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await userService.changePassword(currentUser(req), req.body);
  res.status(204).send();
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  res.json({ users: await userService.listUsers(parseQuery(listUsersQuery, req.query)) });
});

export const setStatus = asyncHandler(async (req: Request, res: Response) => {
  res.json({ user: await userService.setUserStatus(currentUser(req), String(req.params.id), req.body.isActive) });
});

export const audit = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ entries: await userService.listAuditLogs() });
});
