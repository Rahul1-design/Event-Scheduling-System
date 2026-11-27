import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { createBookingSchema, payBookingSchema } from "./schemas";

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.post("/", authorize("ATTENDEE"), validateBody(createBookingSchema), controller.create);
bookingRouter.get("/", authorize("ATTENDEE"), controller.list);
bookingRouter.get("/:id", validateParams(idParams), controller.get);
bookingRouter.post(
  "/:id/pay",
  authorize("ATTENDEE"),
  validateParams(idParams),
  validateBody(payBookingSchema),
  controller.pay,
);
bookingRouter.post("/:id/cancel", authorize("ATTENDEE"), validateParams(idParams), controller.cancel);
bookingRouter.post(
  "/:id/refund",
  authorize("EVENT_ORGANIZER", "VENUE_MANAGER"),
  validateParams(idParams),
  controller.refund,
);
