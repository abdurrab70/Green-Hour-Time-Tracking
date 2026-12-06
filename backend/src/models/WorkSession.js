import mongoose from "mongoose";

const segmentSchema = new mongoose.Schema({
  startedAt: { type: Date, required: true },
  endedAt: { type: Date, default: null },
  durationMs: { type: Number, default: 0 },
}, { _id: false });

const workSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  status: { type: String, enum: ["running", "paused", "completed"], default: "running", index: true },
  startedAt: { type: Date, required: true, default: Date.now },
  endedAt: { type: Date, default: null },
  activeStartedAt: { type: Date, default: Date.now },
  segments: { type: [segmentSchema], default: [] },
  durationMs: { type: Number, default: 0 },
  note: { type: String, trim: true, maxlength: 1000, default: "" },
  timezone: { type: String, default: "UTC" },
  // A sparse unique key guarantees one running/paused session per user.
  activeKey: { type: String, unique: true, sparse: true },
}, { timestamps: true });

workSessionSchema.index({ user: 1, startedAt: -1 });
export default mongoose.model("WorkSession", workSessionSchema);
