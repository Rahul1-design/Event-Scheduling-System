import type { Request, Response } from "express";
import { currentUser } from "../../lib/requestUser";
import { parseQuery } from "../../lib/schemas";
import { asyncHandler } from "../../middleware/asyncHandler";
import * as bookingService from "../bookings/service";
import { listEventsQuery } from "./schemas";
import * as eventService from "./service";

const idOf = (req: Request): string => String(req.params.id);

export const list = asyncHandler(async (req: Request, res: Response) => {
  res.json({ events: await eventService.listEvents(currentUser(req), parseQuery(listEventsQuery, req.query)) });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.getEvent(currentUser(req), idOf(req)) });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json({ event: await eventService.createEvent(currentUser(req), req.body) });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.updateEvent(currentUser(req), idOf(req), req.body) });
});

export const schedule = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.scheduleEvent(currentUser(req), idOf(req), req.body) });
});

export const autoSchedule = asyncHandler(async (req: Request, res: Response) => {
  res.json(await eventService.autoScheduleEvents(currentUser(req), req.body));
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.approveEvent(currentUser(req), idOf(req)) });
});

export const reject = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.rejectEvent(currentUser(req), idOf(req), req.body.reason) });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.cancelEvent(currentUser(req), idOf(req)) });
});

export const complete = asyncHandler(async (req: Request, res: Response) => {
  res.json({ event: await eventService.finalizeEvent(currentUser(req), idOf(req), req.body) });
});

export const listBookings = asyncHandler(async (req: Request, res: Response) => {
  res.json({ bookings: await bookingService.listBookingsForEvent(currentUser(req), idOf(req)) });
});

export const processBookings = asyncHandler(async (req: Request, res: Response) => {
  res.json(await bookingService.processBookingsAsStaff(currentUser(req), idOf(req)));
});
