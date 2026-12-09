import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { requirePermission } from "../../middleware/requirePermission";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { createBookingSchema, payBookingSchema } from "./schemas";

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.post("/", requirePermission("booking:create"), validateBody(createBookingSchema), controller.create);
bookingRouter.get("/", requirePermission("booking:list-own"), controller.list);
bookingRouter.get("/:id", validateParams(idParams), controller.get);
bookingRouter.post(
  "/:id/pay",
  requirePermission("booking:pay"),
  validateParams(idParams),
  validateBody(payBookingSchema),
  controller.pay,
);
bookingRouter.post(
  "/:id/cancel",
  requirePermission("booking:cancel-own"),
  validateParams(idParams),
  controller.cancel,
);
bookingRouter.post(
  "/:id/refund",
  requirePermission("booking:refund"),
  validateParams(idParams),
  controller.refund,
);
