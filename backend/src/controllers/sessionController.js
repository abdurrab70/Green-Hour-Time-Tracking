import WorkSession from "../models/WorkSession.js";
import { getIO } from "../utils/socket.js";

const emitUpdate = (userId, session) => {
  const io = getIO();
  io?.to(`user:${userId}`).emit("work:updated", { session });
};
const currentDuration = (session, now = Date.now()) => session.durationMs + (session.status === "running" && session.activeStartedAt ? Math.max(0, now - new Date(session.activeStartedAt).getTime()) : 0);
const serialize = (session) => ({ ...session.toObject(), liveDurationMs: currentDuration(session) });

export const getActiveSession = async (req, res) => {
  const session = await WorkSession.findOne({ user: req.user._id, status: { $in: ["running", "paused"] } });
  res.json({ success: true, session: session ? serialize(session) : null });
};

export const startSession = async (req, res, next) => {
  try {
    const existing = await WorkSession.findOne({ user: req.user._id, status: { $in: ["running", "paused"] } });
    if (existing) return res.status(409).json({ success: false, message: "You already have an active timer.", session: serialize(existing) });
    const now = new Date();
    const session = await WorkSession.create({ user: req.user._id, status: "running", startedAt: now, activeStartedAt: now, activeKey: String(req.user._id), timezone: req.body.timezone || req.user.timezone || "UTC" });
    emitUpdate(req.user._id, serialize(session));
    res.status(201).json({ success: true, message: "Timer started.", session: serialize(session) });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ success: false, message: "An active timer already exists. Refresh and try again." }); next(error); }
};

export const pauseSession = async (req, res) => {
  const current = await WorkSession.findOne({ user: req.user._id, status: "running" });
  if (!current) return res.status(404).json({ success: false, message: "No running timer was found." });
  const now = new Date();
  const durationMs = Math.max(0, now.getTime() - new Date(current.activeStartedAt).getTime());
  const session = await WorkSession.findOneAndUpdate(
    { _id: current._id, status: "running" },
    { $push: { segments: { startedAt: current.activeStartedAt, endedAt: now, durationMs } }, $inc: { durationMs }, $set: { activeStartedAt: null, status: "paused" } },
    { returnDocument: "after" },
  );
  if (!session) return res.status(409).json({ success: false, message: "The timer was changed on another device. Refresh and try again." });
  emitUpdate(req.user._id, serialize(session));
  res.json({ success: true, message: "Timer paused.", session: serialize(session) });
};

export const resumeSession = async (req, res) => {
  const session = await WorkSession.findOneAndUpdate(
    { user: req.user._id, status: "paused" },
    { $set: { status: "running", activeStartedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!session) return res.status(404).json({ success: false, message: "No paused timer was found." });
  emitUpdate(req.user._id, serialize(session));
  res.json({ success: true, message: "Timer resumed.", session: serialize(session) });
};

export const stopSession = async (req, res) => {
  const note = String(req.body.note || "").trim();
  if (!note) return res.status(400).json({ success: false, message: "Add a short note before ending this session." });
  if (note.length > 1000) return res.status(400).json({ success: false, message: "Note must be 1000 characters or fewer." });
  const current = await WorkSession.findOne({ user: req.user._id, status: { $in: ["running", "paused"] } });
  if (!current) return res.status(404).json({ success: false, message: "No active timer was found." });
  const now = new Date();
  const update = { $set: { status: "completed", endedAt: now, activeStartedAt: null, note }, $unset: { activeKey: 1 } };
  if (current.status === "running" && current.activeStartedAt) {
    const durationMs = Math.max(0, now.getTime() - new Date(current.activeStartedAt).getTime());
    update.$push = { segments: { startedAt: current.activeStartedAt, endedAt: now, durationMs } };
    update.$inc = { durationMs };
  }
  const session = await WorkSession.findOneAndUpdate({ _id: current._id, status: current.status }, update, { returnDocument: "after" });
  if (!session) return res.status(409).json({ success: false, message: "The timer was changed on another device. Refresh and try again." });
  emitUpdate(req.user._id, null);
  res.json({ success: true, message: "Session saved.", session: serialize(session) });
};

export const listSessions = async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const [sessions, total] = await Promise.all([
    WorkSession.find({ user: req.user._id, status: "completed" }).sort({ startedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    WorkSession.countDocuments({ user: req.user._id, status: "completed" }),
  ]);
  res.json({ success: true, sessions, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

export const deleteSession = async (req, res) => {
  const deleted = await WorkSession.findOneAndDelete({ _id: req.params.id, user: req.user._id, status: "completed" });
  if (!deleted) return res.status(404).json({ success: false, message: "Session not found." });
  emitUpdate(req.user._id, null); res.json({ success: true, message: "Session deleted." });
};
