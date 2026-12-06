import jwt from "jsonwebtoken";

export const generateToken = (userId, remember = false) => jwt.sign(
  { id: String(userId) }, process.env.JWT_SECRET,
  { expiresIn: remember ? "30d" : "1d" },
);

export const setAuthCookie = (res, token, remember = false) => res.cookie("token", token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: remember ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000,
  path: "/",
});

export const clearAuthCookie = (res) => res.clearCookie("token", {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
});
