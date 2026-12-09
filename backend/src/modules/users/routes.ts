import { Router } from "express";
import { idParams } from "../../lib/schemas";
import { authenticate } from "../../middleware/authenticate";
import { requirePermission } from "../../middleware/requirePermission";
import { validateBody, validateParams } from "../../middleware/validate";
import * as controller from "./controller";
import { changePasswordSchema, setStatusSchema, updateProfileSchema } from "./schemas";

export const userRouter = Router();

userRouter.use(authenticate);

userRouter.patch("/me", validateBody(updateProfileSchema), controller.updateProfile);
userRouter.post("/me/password", validateBody(changePasswordSchema), controller.changePassword);

// Account administration is a separate capability, not a venue responsibility.
userRouter.get("/", requirePermission("user:view"), controller.list);
userRouter.get("/audit", requirePermission("user:view"), controller.audit);
userRouter.patch(
  "/:id/status",
  requirePermission("user:manage"),
  validateParams(idParams),
  validateBody(setStatusSchema),
  controller.setStatus,
);
