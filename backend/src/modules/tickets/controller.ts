import type { Request, Response } from "express";
import { currentUser } from "../../lib/requestUser";
import { asyncHandler } from "../../middleware/asyncHandler";
import * as ticketService from "./service";

export const list = asyncHandler(async (req: Request, res: Response) => {
  res.json({ tickets: await ticketService.listMyTickets(currentUser(req)) });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  res.json({ ticket: await ticketService.getMyTicket(currentUser(req), String(req.params.id)) });
});

export const verify = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ticketService.verifyTicket(currentUser(req), req.body));
});
