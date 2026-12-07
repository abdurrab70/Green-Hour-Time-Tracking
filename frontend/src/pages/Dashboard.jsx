/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/purity */
/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Download,
  Mail,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import BrandMark from "../components/BrandMark";
import toast from "react-hot-toast";
import {
  api,
  useDeleteSessionMutation,
  useGetActiveSessionQuery,
  useGetHistoryQuery,
  useGetMeQuery,
  useGetReportsQuery,
  useLogoutMutation,
  usePauseSessionMutation,
  useResumeSessionMutation,
  useStartSessionMutation,
  useStopSessionMutation,
} from "../features/auth/api";

const formatDuration = (milliseconds = 0, seconds = false) => {
  const total = Math.max(
    0,
    seconds ? Math.round(milliseconds / 1000) : Math.floor(milliseconds / 1000),
  );
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return seconds
    ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    : `${hours}h ${String(minutes).padStart(2, "0")}m`;
};
const dateTime = (value) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
const shortDate = (value) =>
  new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
    new Date(`${value}T12:00:00`),
  );
const getSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  if (import.meta.env.VITE_API_URL) {
    try {
      return new URL(import.meta.env.VITE_API_URL).origin;
    } catch {
      // Fall through to the local development URL for relative API paths.
    }
  }
  return "http://localhost:5000";
};

function GithubMark({ size = 19 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 .8a11.2 11.2 0 0 0-3.54 21.82c.56.1.76-.24.76-.54v-2.1c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.24-1.62-1.24-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 1.7 2.62 1.21 3.26.93.1-.72.39-1.21.71-1.49-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.08 1.15a10.7 10.7 0 0 1 5.6 0c2.14-1.45 3.08-1.15 3.08-1.15.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3 0 4.29-2.61 5.23-5.1 5.51.4.35.76 1.03.76 2.08v3.06c0 .3.2.65.77.54A11.2 11.2 0 0 0 12 .8Z" />
    </svg>
  );
}

function LiveTimer({ session }) {
  const signature = `${session?._id || "none"}:${session?.status || "idle"}:${session?.activeStartedAt || ""}:${session?.durationMs || 0}`;
  const anchorRef = useRef(null);
  if (!anchorRef.current || anchorRef.current.signature !== signature) {
    anchorRef.current = {
      signature,
      baseMs: session?.liveDurationMs ?? session?.durationMs ?? 0,
      clientTime: performance.now(),
    };
  }

  const [, setTick] = useState(0);
  useEffect(() => {
    if (session?.status !== "running") return undefined;
    const interval = window.setInterval(
      () => setTick((value) => value + 1),
      100,
    );
    return () => window.clearInterval(interval);
  }, [session?._id, session?.status, session?.activeStartedAt]);

  const elapsed = session
    ? anchorRef.current.baseMs +
      (session.status === "running"
        ? Math.max(0, performance.now() - anchorRef.current.clientTime)
        : 0)
    : 0;

  return <div className="timer-display">{formatDuration(elapsed, true)}</div>;
}

export default function Dashboard() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const { data: meData } = useGetMeQuery();
  const user = meData?.user;
  const { data: activeData, isLoading: activeLoading } =
    useGetActiveSessionQuery();
  const { data: historyData } = useGetHistoryQuery();
  const { data: reportData } = useGetReportsQuery(timezone);
  const [startSession, { isLoading: starting }] = useStartSessionMutation();
  const [pauseSession, { isLoading: pausing }] = usePauseSessionMutation();
  const [resumeSession, { isLoading: resuming }] = useResumeSessionMutation();
  const [stopSession, { isLoading: stopping }] = useStopSessionMutation();
  const [logout, { isLoading: signingOut }] = useLogoutMutation();
  const [deleteSession] = useDeleteSessionMutation();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);

  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [period, setPeriod] = useState("daily");
  const [historyPeriod, setHistoryPeriod] = useState("daily");
  const [historyModal, setHistoryModal] = useState(null);
  const [summaryModal, setSummaryModal] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const session = activeData?.session;
  const history = historyData?.sessions || [];

  const summary = reportData?.summary || {};
  const displaySummary = summary;
  // Keep the dashboard render cycle independent from the live clock. The
  // timer owns its own small update loop in LiveTimer.
  const elapsed = session?.liveDurationMs ?? session?.durationMs ?? 0;
  const rawSeries =
    period === "daily"
      ? reportData?.daily || []
      : period === "monthly"
        ? reportData?.monthly || []
        : reportData?.yearly || [];
  const todayParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const dateKeyFor = (value) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));
  const currentMonthKey = todayParts.slice(0, 7);
  const currentYearKey = todayParts.slice(0, 4);
  const sessionsByDay = history.reduce((groups, item) => {
    const key = dateKeyFor(item.startedAt);
    (groups[key] ||= []).push(item);
    return groups;
  }, {});
  const sessionsByMonth = history.reduce((groups, item) => {
    const key = dateKeyFor(item.startedAt).slice(0, 7);
    (groups[key] ||= []).push(item);
    return groups;
  }, {});

  // ---- Monthly list (current month first, then previous months) ----
  const allMonths = useMemo(() => {
    const keys = new Set(Object.keys(sessionsByMonth));
    if (session?.status === "running") keys.add(currentMonthKey);
    return Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((key) => {
        const items = sessionsByMonth[key] || [];
        const [year, month] = key.split("-").map(Number);
        const isLive = key === currentMonthKey && session?.status === "running";
        return {
          key,
          label: new Intl.DateTimeFormat(undefined, {
            month: "long",
            year: "numeric",
          }).format(new Date(year, month - 1, 1)),
          durationMs:
            items.reduce((sum, item) => sum + (item.durationMs || 0), 0) +
            (isLive ? elapsed : 0),
          count: items.length + (isLive ? 1 : 0),
        };
      });
  }, [sessionsByMonth, currentMonthKey, session?.status, elapsed]);

  // ---- Yearly list (current year first, then previous years) ----
  const allYears = useMemo(() => {
    const groups = {};
    Object.entries(sessionsByMonth).forEach(([key, items]) => {
      const year = key.slice(0, 4);
      groups[year] ||= { key: year, durationMs: 0, count: 0 };
      groups[year].durationMs += items.reduce(
        (sum, item) => sum + (item.durationMs || 0),
        0,
      );
      groups[year].count += items.length;
    });
    if (session?.status === "running") {
      groups[currentYearKey] ||= {
        key: currentYearKey,
        durationMs: 0,
        count: 0,
      };
      groups[currentYearKey].durationMs += elapsed;
      groups[currentYearKey].count += 1;
    }
    return Object.values(groups)
      .sort((a, b) => b.key.localeCompare(a.key))
      .map((item) => ({ ...item, label: item.key }));
  }, [sessionsByMonth, currentYearKey, session?.status, elapsed]);

  const todayHistory = (sessionsByDay[todayParts] || []).sort(
    (a, b) => new Date(b.startedAt) - new Date(a.startedAt),
  );

  const historyModalItems = useMemo(() => {
    if (!historyModal) return [];
    if (historyModal.type === "day") {
      return (sessionsByDay[historyModal.key] || [])
        .slice()
        .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
    }
    if (historyModal.type === "month") {
      const [year, month] = historyModal.key.split("-").map(Number);
      const days = new Date(year, month, 0).getDate();
      // Ascending: 1, 2, 3 … last day of the month.
      return Array.from({ length: days }, (_, index) => {
        const key = `${historyModal.key}-${String(index + 1).padStart(2, "0")}`;
        const items = sessionsByDay[key] || [];
        return {
          key,
          label: new Intl.DateTimeFormat(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          }).format(new Date(year, month - 1, index + 1)),
          durationMs:
            items.reduce((sum, item) => sum + (item.durationMs || 0), 0) +
            (key === todayParts && session?.status === "running" ? elapsed : 0),
          count:
            items.length +
            (key === todayParts && session?.status === "running" ? 1 : 0),
        };
      });
    }
    if (historyModal.type === "year") {
      const year = historyModal.key;
      const keys = new Set(
        Object.keys(sessionsByMonth).filter((key) =>
          key.startsWith(`${year}-`),
        ),
      );
      if (
        session?.status === "running" &&
        currentMonthKey.startsWith(`${year}-`)
      ) {
        keys.add(currentMonthKey);
      }
      return Array.from(keys)
        .sort((a, b) => b.localeCompare(a))
        .map((key) => {
          const items = sessionsByMonth[key] || [];
          const [, month] = key.split("-").map(Number);
          const isLive =
            key === currentMonthKey && session?.status === "running";
          return {
            key,
            label: new Intl.DateTimeFormat(undefined, {
              month: "long",
            }).format(new Date(Number(year), month - 1, 1)),
            durationMs:
              items.reduce((sum, item) => sum + (item.durationMs || 0), 0) +
              (isLive ? elapsed : 0),
            count: items.length + (isLive ? 1 : 0),
          };
        });
    }
    return [];
  }, [
    historyModal,
    history,
    session?.status,
    elapsed,
    todayParts,
    sessionsByMonth,
    currentMonthKey,
  ]);

  const historyRows =
    historyPeriod === "daily"
      ? todayHistory
      : historyPeriod === "monthly"
        ? allMonths
        : allYears;

  const series = rawSeries.map((item) => ({
    ...item,
    durationMs: item.durationMs || 0,
  }));
  const chartMax = Math.max(1, ...series.map((item) => item.durationMs || 0));
  const chartLabel = (item) =>
    period === "daily"
      ? shortDate(item.date)
      : period === "monthly"
        ? item.month
        : item.year;
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(new Date()),
    [],
  );
  const modalSessions = useMemo(() => {
    if (!summaryModal) return [];
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    return history
      .filter((item) => {
        const key = new Intl.DateTimeFormat("en-CA", {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(item.startedAt));
        if (summaryModal === "today") return key === parts;
        if (summaryModal === "month")
          return key.slice(0, 7) === parts.slice(0, 7);
        return key.slice(0, 4) === parts.slice(0, 4);
      })
      .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  }, [summaryModal, history, timezone]);
  const modalConfig = summaryModal
    ? {
        today: {
          title: "Today's time",
          eyebrow: "DAILY SUMMARY",
          total: displaySummary.todayMs,
          count: summary.todayCount || 0,
          description: "Your focused work today.",
        },
        month: {
          title: "This month",
          eyebrow: "MONTHLY SUMMARY",
          total: displaySummary.monthMs,
          count: summary.monthCount || 0,
          description: "Your progress throughout this month.",
        },
        year: {
          title: "This year",
          eyebrow: "YEARLY SUMMARY",
          total: displaySummary.yearMs,
          count: summary.yearCount || 0,
          description: "A look at your work across this year.",
        },
      }[summaryModal]
    : null;
  useEffect(() => {
    if (!summaryModal) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSummaryModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [summaryModal]);

  const run = async (action, success) => {
    try {
      await action().unwrap();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(error?.data?.message || "Something went wrong.");
    }
  };
  const handleStop = async (event) => {
    event.preventDefault();
    if (!note.trim())
      return toast.error("Add a note before saving this session.");
    try {
      await stopSession({ note: note.trim() }).unwrap();
      setNote("");
      setShowNote(false);
      toast.success("Work session saved.");
    } catch (error) {
      toast.error(error?.data?.message || "Could not save this session.");
    }
  };
  const handleLogout = async () => {
    try {
      await logout().unwrap();
      navigate("/login", { replace: true });
      toast.success("Signed out.");
    } catch {
      toast.error("Could not sign out. Try again.");
    }
  };
  const greeting =
    new Date().getHours() < 12
      ? "Good morning"
      : new Date().getHours() < 18
        ? "Good afternoon"
        : "Good evening";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/dashboard">
            <BrandMark />
            <span>Green Hour</span>
          </a>
          <div className="topbar-right">
            <span className="today-label">{dateLabel}</span>
            <div
              className="user-menu-wrap"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setUserMenuOpen(false);
              }}
            >
              <button
                type="button"
                className="user-chip"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((open) => !open)}
              >
                <span className="avatar">
                  {user?.name?.charAt(0)?.toUpperCase() || "G"}
                </span>
                <span className="user-chip-name">
                  {user?.username || "your workspace"}
                </span>
                <span className="user-menu-chevron">▾</span>
              </button>
              {userMenuOpen && (
                <div className="user-menu" role="menu">
                  <div className="user-menu-profile">
                    <strong>{user?.name || "Green Hour user"}</strong>
                    <span>{user?.email || user?.username || ""}</span>
                  </div>
                  <button
                    className="logout-button user-menu-logout"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={signingOut}
                  >
                    <LogOut size={16} />
                    <span>{signingOut ? "Signing out…" : "Sign out"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      <main className="dashboard-main">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">PERSONAL TIME OVERVIEW</p>
            <h1>
              {greeting}, {user?.name?.split(" ")[0] || "there"}.
            </h1>
          </div>
          <div className="live-indicator">
            <span
              className={
                session?.status === "running" ? "live-dot active" : "live-dot"
              }
            />
            {session?.status === "running"
              ? "TIMER RUNNING"
              : session?.status === "paused"
                ? "TIMER PAUSED"
                : "READY WHEN YOU ARE"}
          </div>
        </section>

        <section className="stats-grid">
          <button
            type="button"
            className="stat-card stat-card-button"
            onClick={() => setSummaryModal("today")}
            aria-haspopup="dialog"
          >
            <div className="stat-top">
              <span>TODAY'S TIME</span>
              <Clock3 size={17} />
            </div>
            <strong>{formatDuration(displaySummary.todayMs)}</strong>
            <small>
              Across {summary.todayCount || 0} work sessions{" "}
              <ArrowUpRight size={12} />
            </small>
          </button>
          <button
            type="button"
            className="stat-card stat-card-button"
            onClick={() => setSummaryModal("month")}
            aria-haspopup="dialog"
          >
            <div className="stat-top">
              <span>THIS MONTH</span>
              <CalendarDays size={17} />
            </div>
            <strong>{formatDuration(displaySummary.monthMs)}</strong>
            <small>
              Across {summary.monthCount || 0} work sessions{" "}
              <ArrowUpRight size={12} />
            </small>
          </button>
          <button
            type="button"
            className="stat-card stat-card-button"
            onClick={() => setSummaryModal("year")}
            aria-haspopup="dialog"
          >
            <div className="stat-top">
              <span>THIS YEAR</span>
              <Activity size={17} />
            </div>
            <strong>{formatDuration(displaySummary.yearMs)}</strong>
            <small>
              Across {summary.yearCount || 0} work sessions{" "}
              <ArrowUpRight size={12} />
            </small>
          </button>
          <article className="stat-card stat-card-accent">
            <div className="stat-top">
              <span>ALL-TIME TOTAL</span>
              <ArrowUpRight size={17} />
            </div>
            <strong>{formatDuration(displaySummary.allTimeMs)}</strong>
            <small>{summary.allTimeCount || 0} saved work sessions</small>
          </article>
        </section>

        <section className="work-grid">
          <article className="timer-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">FOCUS SESSION</p>
                <h2>Time, well spent.</h2>
              </div>
              <span className="session-index">GH / TIMER</span>
            </div>
            <LiveTimer session={session} />
            <p className="timer-caption">
              {session?.status === "running"
                ? "Your time is being recorded."
                : session?.status === "paused"
                  ? "Paused. Resume when you're ready."
                  : "Start a session when you're ready to focus."}
            </p>
            <div className="timer-actions">
              {!session && (
                <button
                  className="primary-button timer-primary"
                  onClick={() =>
                    run(
                      () => startSession({ timezone }),
                      "Timer started. Stay in flow.",
                    )
                  }
                  disabled={starting}
                >
                  <Play size={17} fill="currentColor" />
                  {starting ? "Starting…" : "Start session"}
                </button>
              )}
              {session?.status === "running" && (
                <>
                  <button
                    className="secondary-button"
                    onClick={() => run(pauseSession, "Timer paused.")}
                    disabled={pausing}
                  >
                    <Pause size={17} />
                    Pause
                  </button>
                  <button
                    className="primary-button"
                    onClick={() => setShowNote(true)}
                  >
                    <Square size={15} fill="currentColor" />
                    End session
                  </button>
                </>
              )}
              {session?.status === "paused" && (
                <>
                  <button
                    className="primary-button timer-primary"
                    onClick={() => run(resumeSession, "Timer resumed.")}
                    disabled={resuming}
                  >
                    <Play size={17} fill="currentColor" />
                    Resume
                  </button>
                  <button
                    className="secondary-button"
                    onClick={() => setShowNote(true)}
                  >
                    <Square size={15} fill="currentColor" />
                    End session
                  </button>
                </>
              )}
            </div>
            {showNote && (
              <form className="note-panel" onSubmit={handleStop}>
                <label htmlFor="session-note">What did you work on?</label>
                <textarea
                  id="session-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={1000}
                  placeholder="A short note about this work session…"
                  autoFocus
                  required
                />
                <div className="note-actions">
                  <span>{note.length}/1000</span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setShowNote(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="primary-button"
                    disabled={stopping || !note.trim()}
                  >
                    {stopping ? "Saving…" : "Save session"}
                    <ArrowUpRight size={15} />
                  </button>
                </div>
              </form>
            )}
            {session && (
              <div className="session-meta">
                <span>STARTED {dateTime(session.startedAt).toUpperCase()}</span>
                <span>{session.status.toUpperCase()}</span>
              </div>
            )}
            {!session && !activeLoading && (
              <div className="timer-footnote">
                <span className="live-dot" /> Timer continues on the server,
                even if you close this page.
              </div>
            )}
          </article>

          <article className="report-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR ACTIVITY</p>
                <h2>Time in perspective.</h2>
              </div>
              <RefreshCw size={16} />
            </div>
            <div className="period-tabs">
              {["daily", "monthly", "yearly"].map((item) => (
                <button
                  key={item}
                  className={
                    period === item ? "period-tab selected" : "period-tab"
                  }
                  onClick={() => setPeriod(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="chart-area">
              <div className="chart-y-labels">
                <span>100%</span>
                <span>75%</span>
                <span>50%</span>
                <span>25%</span>
                <span>0</span>
              </div>
              <div className="bar-chart">
                {series.map((item, index) => (
                  <div
                    className="bar-column"
                    key={chartLabel(item) + index}
                    title={`${chartLabel(item)} · ${formatDuration(item.durationMs)}`}
                  >
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          height: `${Math.max(item.durationMs ? 4 : 0, (item.durationMs / chartMax) * 100)}%`,
                        }}
                      />
                    </div>
                    <span>
                      {period === "daily" && index % 3 !== 0
                        ? ""
                        : chartLabel(item)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="chart-legend">
              <span>
                <i />
                Tracked work time
              </span>
              <span>
                {formatDuration(
                  series.reduce((total, item) => total + item.durationMs, 0),
                )}{" "}
                total
              </span>
            </div>
          </article>
        </section>

        <section className="history-card">
          <div className="section-heading history-heading">
            <div>
              <h2>Your work history.</h2>
            </div>
            <span className="history-count">
              {historyPeriod === "daily"
                ? `${todayHistory.length} TODAY`
                : historyPeriod === "monthly"
                  ? `${allMonths.length} MONTHS`
                  : `${allYears.length} YEARS`}
            </span>
          </div>
          <div
            className="history-period-tabs"
            role="tablist"
            aria-label="History period"
          >
            {[
              ["daily", "Today"],
              ["monthly", "This month"],
              ["yearly", "This year"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={historyPeriod === value}
                className={
                  historyPeriod === value
                    ? "history-period-tab selected"
                    : "history-period-tab"
                }
                onClick={() => setHistoryPeriod(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {historyPeriod === "daily" ? (
            todayHistory.length ? (
              <div className="history-table-wrap">
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>WORK NOTE</th>
                      <th>STARTED</th>
                      <th>DURATION</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {todayHistory.map((item) => (
                      <tr key={item._id}>
                        <td className="history-note">
                          {item.note || "Focused work session"}
                        </td>
                        <td>
                          {new Intl.DateTimeFormat(undefined, {
                            timeStyle: "short",
                          }).format(new Date(item.startedAt))}
                        </td>
                        <td className="duration-cell">
                          {formatDuration(item.durationMs)}
                        </td>
                        <td>
                          <button
                            className="delete-button"
                            title="Delete session"
                            aria-label="Delete session"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-history">
                <Clock3 size={25} />
                <strong>No work sessions today</strong>
                <span>Today's completed sessions will appear here.</span>
              </div>
            )
          ) : historyRows.length ? (
            <div className="history-period-list">
              {historyRows.map((item) => (
                <button
                  type="button"
                  className="history-period-row"
                  key={item.key}
                  onClick={() =>
                    setHistoryModal({
                      type: historyPeriod === "monthly" ? "month" : "year",
                      key: item.key,
                      label: item.label,
                      durationMs: item.durationMs,
                      count: item.count,
                    })
                  }
                >
                  <span className="history-period-date">
                    <strong>{item.label}</strong>
                    <small>
                      {historyPeriod === "monthly"
                        ? `${item.count} ${item.count === 1 ? "session" : "sessions"}`
                        : `${item.count} sessions in recent records`}
                    </small>
                  </span>
                  <strong className="duration-cell">
                    {formatDuration(item.durationMs)}
                  </strong>
                  <ArrowUpRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-history">
              <CalendarDays size={25} />
              <strong>No history available for this period</strong>
              <span>Your tracked time will appear here as you work.</span>
            </div>
          )}
          <p className="history-footnote">
            {historyPeriod === "yearly"
              ? "Select a year to review its monthly time summary."
              : historyPeriod === "monthly"
                ? "Select a month to view its day-by-day summary."
                : "Only sessions from today are shown."}
          </p>
        </section>
        {historyModal && (
          <div
            className="summary-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setHistoryModal(null);
            }}
          >
            <section
              className="summary-modal history-detail-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="history-detail-title"
            >
              <header className="summary-modal-header">
                <div>
                  <p className="eyebrow">
                    {historyModal.type === "day"
                      ? "DAILY SESSION DETAILS"
                      : historyModal.type === "year"
                        ? "YEARLY MONTHLY SUMMARY"
                        : "MONTHLY DAILY SUMMARY"}
                  </p>
                  <h2 id="history-detail-title">{historyModal.label}</h2>
                  <p>
                    {historyModal.type === "day"
                      ? "Work sessions saved on this date."
                      : historyModal.type === "year"
                        ? "Monthly tracked-time totals for this year."
                        : "Daily tracked-time totals for this month."}
                  </p>
                </div>
                <button
                  type="button"
                  className="summary-modal-close"
                  onClick={() => setHistoryModal(null)}
                  aria-label="Close details"
                >
                  <X size={19} />
                </button>
              </header>
              {historyModal.type === "day" ? (
                <>
                  <div className="summary-modal-total">
                    <span>TOTAL TRACKED TIME</span>
                    <strong>
                      {formatDuration(
                        historyModalItems.reduce(
                          (sum, item) => sum + (item.durationMs || 0),
                          0,
                        ),
                      )}
                    </strong>
                    <small>
                      {historyModalItems.length} saved{" "}
                      {historyModalItems.length === 1 ? "session" : "sessions"}
                    </small>
                  </div>
                  <div className="summary-session-list">
                    {historyModalItems.length ? (
                      historyModalItems.map((item) => (
                        <article className="summary-session-row" key={item._id}>
                          <div className="summary-session-icon">
                            <Clock3 size={16} />
                          </div>
                          <div className="summary-session-info">
                            <strong>
                              {item.note || "Focused work session"}
                            </strong>
                            <span>{dateTime(item.startedAt)}</span>
                          </div>
                          <strong className="duration-cell">
                            {formatDuration(item.durationMs)}
                          </strong>
                        </article>
                      ))
                    ) : (
                      <div className="summary-modal-empty">
                        <Clock3 size={23} />
                        <strong>No saved sessions on this date</strong>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="summary-modal-total">
                    <span>
                      {historyModal.type === "year"
                        ? "YEAR TOTAL"
                        : "MONTH TOTAL"}
                    </span>
                    <strong>{formatDuration(historyModal.durationMs)}</strong>
                    <small>
                      {historyModal.count} sessions in recent records
                    </small>
                  </div>
                  <div className="history-detail-days">
                    {historyModalItems.map((day) => (
                      <div className="history-detail-day" key={day.key}>
                        <span>
                          {day.label}
                          <small>
                            {day.count}{" "}
                            {day.count === 1 ? "session" : "sessions"}
                          </small>
                        </span>
                        <strong>{formatDuration(day.durationMs)}</strong>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <footer className="summary-modal-footer">
                <span>
                  {historyModal.type === "month"
                    ? "Daily totals are calculated from available saved records."
                    : historyModal.type === "year"
                      ? "Monthly totals are calculated from available saved records."
                      : "Session durations are taken from your saved records."}
                </span>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setHistoryModal(null)}
                >
                  Close
                </button>
              </footer>
            </section>
          </div>
        )}
        {deleteTarget && (
          <div
            className="confirm-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isDeletingRecord)
                setDeleteTarget(null);
            }}
          >
            <section
              className="confirm-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-record-title"
            >
              <div className="confirm-modal-icon">
                <Trash2 size={20} />
              </div>
              <p className="eyebrow">DELETE RECORD</p>
              <h2 id="delete-record-title">Delete this work record?</h2>
              <p className="confirm-modal-copy">
                This session will be permanently removed from your work history.
              </p>
              <div className="confirm-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={isDeletingRecord}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="danger-button"
                  disabled={isDeletingRecord}
                  onClick={async () => {
                    setIsDeletingRecord(true);
                    try {
                      await deleteSession(deleteTarget._id).unwrap();
                      toast.success("Record deleted.");
                      setDeleteTarget(null);
                    } catch {
                      toast.error("Could not delete this record.");
                    } finally {
                      setIsDeletingRecord(false);
                    }
                  }}
                >
                  {isDeletingRecord ? "Deleting…" : "Delete record"}
                </button>
              </div>
            </section>
          </div>
        )}
        {summaryModal && modalConfig && (
          <div
            className="summary-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSummaryModal(null);
            }}
          >
            <section
              className="summary-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="summary-modal-title"
            >
              <header className="summary-modal-header">
                <div>
                  <p className="eyebrow">{modalConfig.eyebrow}</p>
                  <h2 id="summary-modal-title">{modalConfig.title}</h2>
                  <p>{modalConfig.description}</p>
                </div>
                <button
                  type="button"
                  className="summary-modal-close"
                  onClick={() => setSummaryModal(null)}
                  aria-label="Close summary"
                >
                  <X size={19} />
                </button>
              </header>
              <div className="summary-modal-total">
                <span>TOTAL TRACKED TIME</span>
                <strong>{formatDuration(modalConfig.total)}</strong>
                <small>
                  {modalConfig.count}{" "}
                  {modalConfig.count === 1 ? "work session" : "work sessions"}
                </small>
              </div>
              <div className="summary-modal-list-heading">
                <div>
                  <span className="eyebrow">SESSION HISTORY</span>
                  <strong>Work records</strong>
                </div>
                <span>{modalSessions.length} shown</span>
              </div>
              {modalSessions.length ? (
                <div className="summary-session-list">
                  {modalSessions.map((item) => (
                    <article className="summary-session-row" key={item._id}>
                      <div className="summary-session-icon">
                        <Clock3 size={16} />
                      </div>
                      <div className="summary-session-info">
                        <strong>{item.note || "Focused work session"}</strong>
                        <span>
                          {dateTime(item.startedAt)}
                          {item.endedAt
                            ? ` · ${dateTime(item.endedAt).split(",").pop().trim()}`
                            : ""}
                        </span>
                      </div>
                      <strong className="duration-cell">
                        {formatDuration(item.durationMs)}
                      </strong>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="summary-modal-empty">
                  <Clock3 size={23} />
                  <strong>No sessions in this period yet</strong>
                  <span>Completed work sessions will appear here.</span>
                </div>
              )}
              <footer className="summary-modal-footer">
                <span>Showing matching records from your recent history.</span>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setSummaryModal(null)}
                >
                  Close
                </button>
              </footer>
            </section>
          </div>
        )}
        <footer className="dashboard-footer">
          <div className="footer-brand-copy">
            <strong>Green Hour</strong>
            <span>Track your time. Understand your progress.</span>
            <small>
              © {new Date().getFullYear()} Green Hour. All rights reserved.
            </small>
          </div>
          <div className="footer-developer">
            <span className="footer-developer-label">DEVELOPED BY</span>
            <strong>Md. Abdur Rab</strong>
          </div>
          <div className="footer-connect">
            <span className="footer-developer-label">CONNECT</span>
            {import.meta.env.VITE_ANDROID_DOWNLOAD_URL && (
              <a
                className="footer-download-link"
                href={import.meta.env.VITE_ANDROID_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Download Green Hour Android app"
              >
                <Download size={16} />
                <span>Download app</span>
              </a>
            )}
            <div className="footer-social-links">
              <a
                href="https://github.com/abdurrab70"
                target="_blank"
                rel="noreferrer"
                aria-label="Visit developer GitHub profile"
                title="GitHub"
              >
                <GithubMark size={19} />
                <span>GitHub</span>
              </a>
              {import.meta.env.VITE_DEVELOPER_EMAIL ? (
                <a
                  href={`mailto:${import.meta.env.VITE_DEVELOPER_EMAIL}`}
                  aria-label="Email the developer"
                  title="Email"
                >
                  <Mail size={19} />
                  <span>Email</span>
                </a>
              ) : (
                <span
                  className="footer-email-unconfigured"
                  title="Set VITE_DEVELOPER_EMAIL to enable email contact"
                >
                  <Mail size={19} />
                  <span>Email</span>
                </span>
              )}
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
