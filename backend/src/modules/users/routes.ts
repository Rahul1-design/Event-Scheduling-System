import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { changePasswordSchema, setStatusSchema, updateProfileSchema } from "./schemas";

export const userRouter = Router();

userRouter.use(authenticate);

userRouter.patch("/me", validateBody(updateProfileSchema), controller.updateProfile);
userRouter.post("/me/password", validateBody(changePasswordSchema), controller.changePassword);

// Venue managers act as administrators for user management.
userRouter.get("/", authorize("VENUE_MANAGER"), controller.list);
userRouter.patch(
  "/:id/status",
  authorize("VENUE_MANAGER"),
  validateParams(idParams),
  validateBody(setStatusSchema),
  controller.setStatus,
);
