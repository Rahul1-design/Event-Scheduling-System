import { Router } from "express";
import { currentUser } from "../../lib/requestUser";
import { asyncHandler } from "../../middleware/asyncHandler";
import { authenticate } from "../../middleware/authenticate";
import { getDashboard } from "./service";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/",
  authenticate,
  asyncHandler(async (req, res) => {
    res.json(await getDashboard(currentUser(req)));
  }),
);
