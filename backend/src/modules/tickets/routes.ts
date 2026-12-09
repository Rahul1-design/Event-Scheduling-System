import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { requirePermission } from "../../middleware/requirePermission";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { verifyTicketSchema } from "./schemas";

export const ticketRouter = Router();

ticketRouter.use(authenticate);

ticketRouter.get("/", requirePermission("ticket:list-own"), controller.list);
ticketRouter.post(
  "/verify",
  requirePermission("ticket:verify"),
  validateBody(verifyTicketSchema),
  controller.verify,
);
ticketRouter.get("/:id", requirePermission("ticket:list-own"), validateParams(idParams), controller.get);
