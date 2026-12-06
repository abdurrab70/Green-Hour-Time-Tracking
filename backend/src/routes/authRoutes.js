import { Router } from "express";
import rateLimit from "express-rate-limit";
import { register, login, googleLogin, forgotPassword, resetPassword, magicLogin, logout, getMe } from "../controllers/authController.js";
import protect from "../middleware/authMiddleware.js";
import { registerValidator, loginValidator } from "../validators/authValidator.js";

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, message: "Too many attempts. Please try again in 15 minutes." } });
const recoveryLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, message: "Too many recovery attempts. Try again later." } });
router.post("/register", authLimiter, registerValidator, register);
router.post("/login", authLimiter, loginValidator, login);
router.post("/google", authLimiter, googleLogin);
router.post("/forgot-password", recoveryLimiter, forgotPassword);
router.post("/reset-password", recoveryLimiter, resetPassword);
router.get("/magic-login/:token", recoveryLimiter, magicLogin);
router.post("/logout", logout);
router.get("/me", protect, getMe);
export default router;
