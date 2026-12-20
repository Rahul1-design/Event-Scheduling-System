import type { Request, Response } from "express";
import { currentUser } from "../../lib/requestUser";
import { asyncHandler } from "../../middleware/asyncHandler";
import * as bookingService from "./service";

const idOf = (req: Request): string => String(req.params.id);

export const create = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json({
    booking: await bookingService.createBooking(currentUser(req), req.body),
  });
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  res.json({ bookings: await bookingService.listMyBookings(currentUser(req)) });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  res.json({
    booking: await bookingService.getBooking(currentUser(req), idOf(req)),
  });
});

export const pay = asyncHandler(async (req: Request, res: Response) => {
  res.json({
    booking: await bookingService.payBooking(
      currentUser(req),
      idOf(req),
      req.body,
    ),
  });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  res.json({
    booking: await bookingService.cancelBooking(currentUser(req), idOf(req)),
  });
});

export const refund = asyncHandler(async (req: Request, res: Response) => {
  res.json({
    booking: await bookingService.refundBooking(currentUser(req), idOf(req)),
  });
});
