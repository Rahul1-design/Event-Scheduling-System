import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middleware/authenticate";
import { validateBody } from "../../middleware/validate";
import * as authController from "./controller";
import { loginSchema, registerSchema } from "./schemas";

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many attempts. Try again later.",
      },
    });
  },
});

export const authRouter = Router();

authRouter.post("/register", authRateLimit, validateBody(registerSchema), authController.register);
authRouter.post("/login", authRateLimit, validateBody(loginSchema), authController.login);
authRouter.post("/refresh", authController.refresh);
authRouter.post("/logout", authController.logout);
authRouter.get("/me", authenticate, authController.me);
