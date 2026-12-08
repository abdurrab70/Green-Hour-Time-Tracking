import { Router } from "express";
import rateLimit from "express-rate-limit";
import protect from "../middleware/authMiddleware.js";
import { sendContactMessage } from "../controllers/contactController.js";

const router = Router();
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many messages. Please try again in 15 minutes." },
});
router.post("/", protect, contactLimiter, sendContactMessage);
export default router;
