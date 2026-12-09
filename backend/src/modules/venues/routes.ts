import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { requirePermission } from "../../middleware/requirePermission";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { availabilityParams, availabilitySchema, createVenueSchema, updateVenueSchema } from "./schemas";

export const venueRouter = Router();

venueRouter.use(authenticate);

venueRouter.get("/", controller.list);
venueRouter.post("/", requirePermission("venue:create"), validateBody(createVenueSchema), controller.create);

venueRouter.get("/:id", validateParams(idParams), controller.get);
venueRouter.patch(
  "/:id",
  requirePermission("venue:update"),
  validateParams(idParams),
  validateBody(updateVenueSchema),
  controller.update,
);
venueRouter.delete("/:id", requirePermission("venue:delete"), validateParams(idParams), controller.remove);

venueRouter.get("/:id/schedule", validateParams(idParams), controller.schedule);
venueRouter.get("/:id/availability", validateParams(idParams), controller.listAvailability);
venueRouter.post(
  "/:id/availability",
  requirePermission("venue:availability"),
  validateParams(idParams),
  validateBody(availabilitySchema),
  controller.addAvailability,
);
venueRouter.delete(
  "/:id/availability/:availabilityId",
  requirePermission("venue:availability"),
  validateParams(availabilityParams),
  controller.removeAvailability,
);
