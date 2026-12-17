import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middleware/authenticate";
import { validateBody } from "../../middleware/validate";
import * as authController from "./controller";
import * as oauthController from "./oauth/oauth.controller";
import { loginSchema, registerSchema, resendVerificationSchema, verifyEmailSchema } from "./schemas";

function createLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "RATE_LIMITED", message } });
    },
  });
}

const authRateLimit = createLimiter(20, "Too many attempts. Try again later.");
// Each attempt at a 6-digit code is a guess, so these are stricter.
const verifyRateLimit = createLimiter(10, "Too many verification attempts. Try again in a few minutes.");
const resendRateLimit = createLimiter(5, "Too many code requests. Try again in a few minutes.");

export const authRouter = Router();

authRouter.post("/register", authRateLimit, validateBody(registerSchema), authController.register);
authRouter.post("/login", authRateLimit, validateBody(loginSchema), authController.login);
authRouter.post("/verify-email", verifyRateLimit, validateBody(verifyEmailSchema), authController.verifyEmail);
authRouter.post(
  "/resend-verification",
  resendRateLimit,
  validateBody(resendVerificationSchema),
  authController.resendVerification,
);
authRouter.get("/providers", oauthController.providers);
authRouter.get("/google", authRateLimit, oauthController.googleStart);
authRouter.get("/google/callback", authRateLimit, oauthController.googleCallback);
authRouter.post("/refresh", authController.refresh);
authRouter.post("/logout", authController.logout);
authRouter.get("/me", authenticate, authController.me);
