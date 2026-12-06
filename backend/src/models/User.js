import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 4, maxlength: 32 },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 4, maxlength: 32 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, select: false, minlength: 6 },
  providers: { type: [String], default: ["password"] },
  googleId: { type: String, sparse: true, unique: true },
  resetCodeHash: { type: String, select: false },
  resetCodeExpiresAt: Date,
  magicTokenHash: { type: String, select: false },
  magicTokenExpiresAt: Date,
  timezone: { type: String, default: "UTC" },
}, { timestamps: true });

export default mongoose.model("User", userSchema);
