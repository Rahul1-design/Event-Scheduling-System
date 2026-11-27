import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { verifyTicketSchema } from "./schemas";

export const ticketRouter = Router();

ticketRouter.use(authenticate);

ticketRouter.get("/", authorize("ATTENDEE"), controller.list);
ticketRouter.post(
  "/verify",
  authorize("VENUE_MANAGER", "EVENT_ORGANIZER"),
  validateBody(verifyTicketSchema),
  controller.verify,
);
ticketRouter.get("/:id", authorize("ATTENDEE"), validateParams(idParams), controller.get);
