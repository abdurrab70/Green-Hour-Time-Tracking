import crypto from "node:crypto";
export const randomCode = () => String(crypto.randomInt(100000, 1000000));
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("hex");
export const hashValue = (value) => crypto.createHash("sha256").update(value).digest("hex");
export const makeUsername = (name) => {
  const base = String(name || "member").toLowerCase().normalize("NFKD").replace(/[^a-z0-9_]/g, "").slice(0, 22) || "member";
  return `${base}_${crypto.randomBytes(3).toString("hex")}`.slice(0, 32);
};
