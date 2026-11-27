import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import {
  autoScheduleSchema,
  createEventSchema,
  rejectEventSchema,
  scheduleEventSchema,
  updateEventSchema,
} from "./schemas";

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get("/", controller.list);
eventRouter.post("/", authorize("EVENT_ORGANIZER"), validateBody(createEventSchema), controller.create);
eventRouter.post(
  "/auto-schedule",
  authorize("EVENT_ORGANIZER"),
  validateBody(autoScheduleSchema),
  controller.autoSchedule,
);

eventRouter.get("/:id", validateParams(idParams), controller.get);
eventRouter.patch(
  "/:id",
  authorize("EVENT_ORGANIZER"),
  validateParams(idParams),
  validateBody(updateEventSchema),
  controller.update,
);
eventRouter.post(
  "/:id/schedule",
  authorize("EVENT_ORGANIZER"),
  validateParams(idParams),
  validateBody(scheduleEventSchema),
  controller.schedule,
);
eventRouter.post("/:id/approve", authorize("VENUE_MANAGER"), validateParams(idParams), controller.approve);
eventRouter.post(
  "/:id/reject",
  authorize("VENUE_MANAGER"),
  validateParams(idParams),
  validateBody(rejectEventSchema),
  controller.reject,
);
eventRouter.post(
  "/:id/cancel",
  authorize("EVENT_ORGANIZER", "VENUE_MANAGER"),
  validateParams(idParams),
  controller.cancel,
);
eventRouter.get(
  "/:id/bookings",
  authorize("EVENT_ORGANIZER", "VENUE_MANAGER"),
  validateParams(idParams),
  controller.listBookings,
);
eventRouter.post(
  "/:id/bookings/process",
  authorize("EVENT_ORGANIZER", "VENUE_MANAGER"),
  validateParams(idParams),
  controller.processBookings,
);
