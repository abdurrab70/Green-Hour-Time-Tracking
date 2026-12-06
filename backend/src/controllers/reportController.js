import WorkSession from "../models/WorkSession.js";

const partsFor = (date, timezone) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { day: `${value.year}-${value.month}-${value.day}`, month: `${value.year}-${value.month}`, year: value.year };
};
const addCalendarDays = (key, amount) => {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + amount, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
};
const addCalendarMonths = (key, amount) => {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + amount, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
};
const splitIntervalByLocalDay = (start, end, timezone) => {
  const chunks = []; let cursor = new Date(start);
  while (cursor < end) {
    const dateParts = partsFor(cursor, timezone);
    let boundary = new Date(end);
    let high = new Date(cursor.getTime() + 60 * 60 * 1000);
    while (high < end && partsFor(high, timezone).day === dateParts.day) high = new Date(high.getTime() + 60 * 60 * 1000);
    if (high < end || partsFor(high, timezone).day !== dateParts.day) {
      let low = new Date(high.getTime() - 60 * 60 * 1000);
      while (high.getTime() - low.getTime() > 1000) {
        const middle = new Date(Math.floor((low.getTime() + high.getTime()) / 2));
        if (partsFor(middle, timezone).day === dateParts.day) low = middle; else high = middle;
      }
      boundary = high;
    }
    const chunkEnd = boundary < end ? boundary : end;
    const durationMs = Math.max(0, chunkEnd.getTime() - cursor.getTime());
    if (durationMs) chunks.push({ ...dateParts, durationMs });
    if (chunkEnd <= cursor) break;
    cursor = chunkEnd;
  }
  return chunks;
};

export const getReports = async (req, res) => {
  let timezone = req.query.timezone || req.user.timezone || "UTC";
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { timezone = "UTC"; }
  const now = new Date();
  const today = partsFor(now, timezone);
  const sessions = await WorkSession.find({ user: req.user._id, status: { $in: ["completed", "running", "paused"] } }).lean();
  const dailyTotals = new Map(); const monthlyTotals = new Map(); const yearlyTotals = new Map();
  let todayCount = 0; let monthCount = 0; let yearCount = 0; let todayMs = 0; let monthMs = 0; let yearMs = 0; let allTimeMs = 0;

  for (const session of sessions) {
    const sessionDate = partsFor(new Date(session.startedAt), timezone);
    if (sessionDate.day === today.day) todayCount += 1;
    if (sessionDate.month === today.month) monthCount += 1;
    if (sessionDate.year === today.year) yearCount += 1;
    const segments = [...(session.segments || [])];
    if (session.status === "running" && session.activeStartedAt) segments.push({ startedAt: session.activeStartedAt, endedAt: now });
    for (const segment of segments) {
      const start = new Date(segment.startedAt);
      const end = segment.endedAt ? new Date(segment.endedAt) : now;
      if (end <= start) continue;
      for (const chunk of splitIntervalByLocalDay(start, end, timezone)) {
        dailyTotals.set(chunk.day, (dailyTotals.get(chunk.day) || 0) + chunk.durationMs);
        monthlyTotals.set(chunk.month, (monthlyTotals.get(chunk.month) || 0) + chunk.durationMs);
        yearlyTotals.set(chunk.year, (yearlyTotals.get(chunk.year) || 0) + chunk.durationMs);
        allTimeMs += chunk.durationMs;
        if (chunk.day === today.day) todayMs += chunk.durationMs;
        if (chunk.month === today.month) monthMs += chunk.durationMs;
        if (chunk.year === today.year) yearMs += chunk.durationMs;
      }
    }
  }

  const daily = Array.from({ length: 30 }, (_, index) => {
    const date = addCalendarDays(today.day, index - 29);
    return { date, durationMs: dailyTotals.get(date) || 0 };
  });
  const monthly = Array.from({ length: 12 }, (_, index) => {
    const month = addCalendarMonths(today.month, index - 11);
    return { month, durationMs: monthlyTotals.get(month) || 0 };
  });
  const currentYear = Number(today.year);
  const yearly = Array.from({ length: 5 }, (_, index) => {
    const year = String(currentYear - 4 + index);
    return { year, durationMs: yearlyTotals.get(year) || 0 };
  });

  res.json({ success: true, generatedAt: now.getTime(), timezone, summary: { todayCount, monthCount, yearCount, allTimeCount: sessions.length, todayMs, monthMs, yearMs, allTimeMs }, daily, monthly, yearly });
};
