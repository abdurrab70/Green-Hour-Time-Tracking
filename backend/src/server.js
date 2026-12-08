import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { createServer } from "node:http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import authRoutes from "./routes/authRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import { setIO } from "./utils/socket.js";
import User from "./models/User.js";
import WorkSession from "./models/WorkSession.js";
import { isEmailConfigured } from "./config/mailer.js";

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((item) => item.trim().replace(/\/$/, ""))
  .filter(Boolean);
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: (origin, callback) => !origin || allowedOrigins.includes(origin) ? callback(null, true) : callback(new Error("Origin is not allowed by CORS.")), credentials: true }));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: true, limit: "20kb" }));
app.use(cookieParser());
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, message: "Too many requests. Please try again later." } }));

const io = new Server(httpServer, { cors: { origin: allowedOrigins, credentials: true } });
io.use((socket, next) => {
  try {
    const cookieHeader = socket.handshake.headers.cookie || "";
    const tokenCookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("token="));
    const cookieToken = tokenCookie ? decodeURIComponent(tokenCookie.slice(6)) : null;
    const token = socket.handshake.auth?.token || cookieToken;
    if (!token) return next(new Error("Unauthorized"));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id;
    next();
  } catch { next(new Error("Unauthorized")); }
});
io.on("connection", (socket) => socket.join(`user:${socket.userId}`));
setIO(io);

app.get("/", (_req, res) => res.json({ success: true, message: "GreenHour API is running." }));
app.get("/api/health", (_req, res) => res.json({
  success: true,
  database: mongoose.connection.readyState === 1 ? "Connected" : "Disconnected",
  realtime: "Socket.IO enabled",
  email: isEmailConfigured() ? "SMTP configured" : "SMTP not configured",
}));
app.use("/api/auth", authRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/contact", contactRoutes);
app.use((_req, res) => res.status(404).json({ success: false, message: "The requested route was not found." }));
app.use((err, _req, res, _next) => {
  console.error("Server error:", err);
  res.status(err.status || 500).json({ success: false, message: process.env.NODE_ENV === "production" ? "Something went wrong. Please try again." : err.message || "Internal server error." });
});

const start = async () => {
  try {
    if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing.");
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing.");
    await mongoose.connect(process.env.MONGODB_URI);
    await Promise.all([User.init(), WorkSession.init()]);
    httpServer.listen(PORT, () => console.log(`GreenHour API listening on http://localhost:${PORT}`));
  } catch (error) { console.error("Startup failed:", error.message); process.exit(1); }
};
start();
