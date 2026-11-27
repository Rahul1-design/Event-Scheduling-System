import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { availabilityParams, availabilitySchema, createVenueSchema, updateVenueSchema } from "./schemas";

export const venueRouter = Router();

venueRouter.use(authenticate);

venueRouter.get("/", controller.list);
venueRouter.post("/", authorize("VENUE_MANAGER"), validateBody(createVenueSchema), controller.create);

venueRouter.get("/:id", validateParams(idParams), controller.get);
venueRouter.patch(
  "/:id",
  authorize("VENUE_MANAGER"),
  validateParams(idParams),
  validateBody(updateVenueSchema),
  controller.update,
);
venueRouter.delete("/:id", authorize("VENUE_MANAGER"), validateParams(idParams), controller.remove);

venueRouter.get("/:id/schedule", validateParams(idParams), controller.schedule);
venueRouter.get("/:id/availability", validateParams(idParams), controller.listAvailability);
venueRouter.post(
  "/:id/availability",
  authorize("VENUE_MANAGER"),
  validateParams(idParams),
  validateBody(availabilitySchema),
  controller.addAvailability,
);
venueRouter.delete(
  "/:id/availability/:availabilityId",
  authorize("VENUE_MANAGER"),
  validateParams(availabilityParams),
  controller.removeAvailability,
);
