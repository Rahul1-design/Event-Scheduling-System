import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { requirePermission } from "../../middleware/requirePermission";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import {
  autoScheduleSchema,
  createEventSchema,
  finalizeEventSchema,
  rejectEventSchema,
  scheduleEventSchema,
  updateEventSchema,
} from "./schemas";

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get("/", controller.list);
eventRouter.post("/", requirePermission("event:create"), validateBody(createEventSchema), controller.create);
eventRouter.post(
  "/auto-schedule",
  requirePermission("event:schedule"),
  validateBody(autoScheduleSchema),
  controller.autoSchedule,
);

eventRouter.get("/:id", validateParams(idParams), controller.get);
eventRouter.patch(
  "/:id",
  requirePermission("event:update"),
  validateParams(idParams),
  validateBody(updateEventSchema),
  controller.update,
);
eventRouter.post(
  "/:id/schedule",
  requirePermission("event:schedule"),
  validateParams(idParams),
  validateBody(scheduleEventSchema),
  controller.schedule,
);
eventRouter.post("/:id/approve", requirePermission("event:approve"), validateParams(idParams), controller.approve);
eventRouter.post(
  "/:id/reject",
  requirePermission("event:reject"),
  validateParams(idParams),
  validateBody(rejectEventSchema),
  controller.reject,
);
eventRouter.post(
  "/:id/cancel",
  requirePermission("event:cancel"),
  validateParams(idParams),
  controller.cancel,
);
eventRouter.post(
  "/:id/complete",
  requirePermission("event:finalize"),
  validateParams(idParams),
  validateBody(finalizeEventSchema),
  controller.complete,
);
eventRouter.get(
  "/:id/bookings",
  requirePermission("booking:list"),
  validateParams(idParams),
  controller.listBookings,
);
eventRouter.post(
  "/:id/bookings/process",
  requirePermission("booking:process"),
  validateParams(idParams),
  controller.processBookings,
);
