import type { Request, Response } from "express";
import { asyncHandler } from "../../middleware/asyncHandler";
import { currentUser } from "../../lib/requestUser";
import { parseQuery } from "../../lib/schemas";
import { listVenuesQuery } from "./schemas";
import * as venueService from "./service";

const idOf = (req: Request): string => String(req.params.id);

export const list = asyncHandler(async (req: Request, res: Response) => {
  const venues = await venueService.listVenues(currentUser(req), parseQuery(listVenuesQuery, req.query));
  res.json({ venues });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  res.json({ venue: await venueService.getVenue(currentUser(req), idOf(req)) });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json({ venue: await venueService.createVenue(currentUser(req), req.body) });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  res.json({ venue: await venueService.updateVenue(currentUser(req), idOf(req), req.body) });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await venueService.deleteVenue(currentUser(req), idOf(req));
  res.status(204).send();
});

export const listAvailability = asyncHandler(async (req: Request, res: Response) => {
  res.json({ availability: await venueService.listAvailability(currentUser(req), idOf(req)) });
});

export const addAvailability = asyncHandler(async (req: Request, res: Response) => {
  const window = await venueService.addAvailability(currentUser(req), idOf(req), req.body);
  res.status(201).json({ availability: window });
});

export const removeAvailability = asyncHandler(async (req: Request, res: Response) => {
  await venueService.removeAvailability(currentUser(req), idOf(req), String(req.params.availabilityId));
  res.status(204).send();
});

export const schedule = asyncHandler(async (req: Request, res: Response) => {
  res.json(await venueService.getVenueSchedule(currentUser(req), idOf(req)));
});

export const addSpecialHours = asyncHandler(async (req: Request, res: Response) => {
  const specialHours = await venueService.addSpecialHours(currentUser(req), idOf(req), req.body);
  res.status(201).json({ specialHours });
});

export const removeSpecialHours = asyncHandler(async (req: Request, res: Response) => {
  await venueService.removeSpecialHours(currentUser(req), idOf(req), String(req.params.exceptionId));
  res.status(204).send();
});

export const addClosure = asyncHandler(async (req: Request, res: Response) => {
  const closure = await venueService.addClosure(currentUser(req), idOf(req), req.body);
  res.status(201).json({ closure });
});

export const removeClosure = asyncHandler(async (req: Request, res: Response) => {
  await venueService.removeClosure(currentUser(req), idOf(req), String(req.params.exceptionId));
  res.status(204).send();
});
