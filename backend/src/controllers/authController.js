import bcrypt from "bcryptjs";
import { validationResult } from "express-validator";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import { generateToken, setAuthCookie, clearAuthCookie } from "../utils/token.js";
import { hashValue, makeUsername, randomToken, randomCode } from "../utils/crypto.js";
import { sendAuthEmail } from "../config/mailer.js";
import { welcomeEmail, recoveryEmail } from "../config/emailTemplates.js";

const googleClient = new OAuth2Client();
const publicUser = (user) => ({ id: user._id, name: user.name, username: user.username, email: user.email, createdAt: user.createdAt });
const finishAuth = (req, res, user, remember = false, status = 200, message = "Signed in successfully.") => {
  const isMobile = req.headers["x-client-platform"] === "mobile";
  const persistent = remember || isMobile;
  const token = generateToken(user._id, persistent);
  setAuthCookie(res, token, persistent);
  const payload = { success: true, message, user: publicUser(user) };
  if (isMobile) payload.token = token;
  return res.status(status).json(payload);
};

export const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });
    const { name, username, email, password } = req.body;
    const existing = await User.findOne({ $or: [{ username: username.toLowerCase().trim() }, { email: email.toLowerCase().trim() }] });
    if (existing) return res.status(409).json({ success: false, message: existing.username === username.toLowerCase().trim() ? "Username is already taken." : "Email is already registered." });
    const user = await User.create({ name: name.trim(), username: username.toLowerCase().trim(), email: email.toLowerCase().trim(), password: await bcrypt.hash(password, 12), providers: ["password"] });

    // Account creation must succeed even if the SMTP provider is temporarily unavailable.
    try {
      const message = welcomeEmail({ name: user.name });
      sendAuthEmail({ to: user.email, ...message }).catch((emailError) => {
        console.error("Welcome email could not be sent:", emailError.message);
      });
    } catch (emailError) {
      console.error("Welcome email could not be prepared:", emailError.message);
    }

    return finishAuth(req, res, user, false, 201, "Your Green Hour account is ready.");
  } catch (error) { if (error.code === 11000) return res.status(409).json({ success: false, message: "Username or email is already registered." }); next(error); }
};

export const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });
    const { identifier, password, rememberMe } = req.body;
    const value = identifier.trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: value }, { username: value }] }).select("+password");
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ success: false, message: "Incorrect username/email or password." });
    return finishAuth(req, res, user, rememberMe === true, 200, "Welcome back.");
  } catch (error) { next(error); }
};

export const googleLogin = async (req, res, next) => {
  try {
    const { credential, rememberMe } = req.body;
    if (!credential) return res.status(400).json({ success: false, message: "Google credential is required." });
    const audiences = [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_IOS_CLIENT_ID, process.env.GOOGLE_ANDROID_CLIENT_ID].filter(Boolean);
    if (!audiences.length) return res.status(503).json({ success: false, message: "Google sign-in is not configured yet." });
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: audiences });
    const profile = ticket.getPayload();
    if (!profile?.email || !profile.email_verified) return res.status(401).json({ success: false, message: "Google email could not be verified." });
    let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email: profile.email.toLowerCase() }] });
    if (user) {
      if (!user.providers.includes("google")) user.providers.push("google");
      if (!user.googleId) user.googleId = profile.sub;
      if (!user.name && profile.name) user.name = profile.name.slice(0, 32);
      await user.save();
    } else {
      const name = (profile.name || profile.given_name || "GreenHour User").trim().slice(0, 32);
      user = await User.create({ name: name.length >= 4 ? name : `${name} User`, username: makeUsername(name), email: profile.email.toLowerCase(), googleId: profile.sub, providers: ["google"] });
      try {
        const message = welcomeEmail({ name: user.name });
        sendAuthEmail({ to: user.email, ...message }).catch((emailError) => {
          console.error("Google signup welcome email could not be sent:", emailError.message);
        });
      } catch (emailError) {
        console.error("Google signup welcome email could not be prepared:", emailError.message);
      }
    }
    return finishAuth(req, res, user, rememberMe === true, 200, "Google sign-in successful.");
  } catch (error) { next(error); }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ success: false, message: "Enter a valid email address." });
    const user = await User.findOne({ email });
    // Do not reveal whether an account exists.
    if (!user) return res.json({ success: true, message: "If the account exists, a sign-in email has been sent." });
    const code = randomCode();
    const magicToken = randomToken(32);
    const expires = new Date(Date.now() + 5 * 60 * 1000);
    user.resetCodeHash = hashValue(code);
    user.resetCodeExpiresAt = expires;
    user.magicTokenHash = hashValue(magicToken);
    user.magicTokenExpiresAt = expires;
    await user.save();
    const appBaseUrl = (process.env.APP_BASE_URL || (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim()).replace(/\/+$/, "");
    const mobileScheme = (process.env.MOBILE_SCHEME || "greenhour").replace(/[^a-z0-9+.-]/gi, "");
    const link = `${appBaseUrl}/auth/magic/${magicToken}`;
    const mobileLink = mobileScheme ? `${mobileScheme}://auth/magic/${magicToken}` : "";
    const message = recoveryEmail({
      name: user.name,
      code,
      webLink: link,
      mobileLink,
    });
    await sendAuthEmail({ to: user.email, ...message });
    return res.json({ success: true, message: "If the account exists, a sign-in email has been sent." });
  } catch (error) { next(error); }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { email, code, password, confirmPassword } = req.body;
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ success: false, message: "Enter a valid email address." });
    if (!/^\d{6}$/.test(String(code || ""))) return res.status(400).json({ success: false, message: "Enter the 6-digit code." });
    if (typeof password !== "string" || password.length < 6 || password.length > 72) return res.status(400).json({ success: false, message: "Password must be between 6 and 72 characters." });
    if (password !== confirmPassword) return res.status(400).json({ success: false, message: "Passwords do not match." });
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+resetCodeHash");
    if (!user || !user.resetCodeHash || user.resetCodeExpiresAt < new Date() || user.resetCodeHash !== hashValue(String(code))) return res.status(400).json({ success: false, message: "The code is invalid or has expired." });
    user.password = await bcrypt.hash(password, 12);
    if (!user.providers.includes("password")) user.providers.push("password");
    user.resetCodeHash = undefined; user.resetCodeExpiresAt = undefined;
    user.magicTokenHash = undefined; user.magicTokenExpiresAt = undefined;
    await user.save();
    return res.json({ success: true, message: "Password updated. You can now sign in with your new password." });
  } catch (error) { next(error); }
};

export const magicLogin = async (req, res, next) => {
  try {
    const tokenHash = hashValue(req.params.token || "");
    const user = await User.findOne({ magicTokenHash: tokenHash, magicTokenExpiresAt: { $gt: new Date() } }).select("+magicTokenHash");
    if (!user) return res.status(400).json({ success: false, message: "This sign-in link is invalid or has expired." });
    user.magicTokenHash = undefined; user.magicTokenExpiresAt = undefined;
    user.resetCodeHash = undefined; user.resetCodeExpiresAt = undefined;
    await user.save();
    return finishAuth(req, res, user, false, 200, "You are signed in.");
  } catch (error) { next(error); }
};

export const logout = (req, res) => { clearAuthCookie(res); return res.json({ success: true, message: "You have signed out." }); };
export const getMe = (req, res) => res.json({ success: true, user: publicUser(req.user) });
