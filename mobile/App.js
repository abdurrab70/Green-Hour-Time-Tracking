import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";
import { makeRedirectUri } from "expo-auth-session";
import { useURL } from "expo-linking";
import { io } from "socket.io-client";

WebBrowser.maybeCompleteAuthSession();

const API = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:5000/api";

const SOCKET = process.env.EXPO_PUBLIC_SOCKET_URL || "http://10.0.2.2:5000";
const WEBSITE_URL = process.env.EXPO_PUBLIC_WEBSITE_URL || "http://localhost:5173";

// Green Hour balanced slate palette: softer surfaces and readable contrast.
const C = {
  app: "#303943",
  header: "#39444F",
  card: "#424E5A",
  raised: "#4B5864",
  text: "#F5F7F9",
  secondary: "#D1D9E0",
  accent: "#BBDCE8",
  line: "#5A6874",
  muted: "#B6C1CA",
  mint: "#B4DCCB",
  blue: "#BBD5F0",
  amber: "#E2CEA8",
};

async function apiRequest(path, { method = "GET", body, token } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-client-platform": "mobile",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Request failed. Check your connection and try again.",
    );
  }

  return data;
}

const duration = (ms = 0, withSeconds = false) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  return withSeconds
    ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${h}h ${String(m).padStart(2, "0")}m`;
};

const localTimezone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize = "none",
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        style={styles.input}
      />
    </View>
  );
}

function Button({ title, onPress, secondary, disabled, icon }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        secondary && styles.buttonSecondary,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[styles.buttonText, secondary && styles.buttonSecondaryText]}
      >
        {icon ? `${icon}  ` : ""}
        {title}
      </Text>
    </Pressable>
  );
}

function GoogleAuthButton({ onPress, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.googleAuthButton, disabled && styles.disabled]}
    >
      <Text style={styles.googleLetter}>G</Text>
    </Pressable>
  );
}

export default function App() {
  const [screen, setScreen] = useState("loading");
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    identifier: "",
    password: "",
    confirmPassword: "",
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [active, setActive] = useState(null);
  const [history, setHistory] = useState([]);
  const [reports, setReports] = useState(null);

  const [reportPeriod, setReportPeriod] = useState("daily");
  const [now, setNow] = useState(Date.now());

  const [note, setNote] = useState("");
  const [stopVisible, setStopVisible] = useState(false);
  const [summaryModal, setSummaryModal] = useState(null);
  const [profileVisible, setProfileVisible] = useState(false);
  const [summarySessions, setSummarySessions] = useState([]);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const socketRef = useRef(null);
  const url = useURL();

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    redirectUri: makeRedirectUri({
      native: "com.greenhour.app:/oauthredirect",
    }),
    scopes: ["openid", "profile", "email"],
  });

  const refreshAll = useCallback(async (authToken) => {
    const [me, activeResult, reportResult, historyResult] = await Promise.all([
      apiRequest("/auth/me", { token: authToken }),

      apiRequest("/sessions/active", {
        token: authToken,
      }),

      apiRequest(`/reports?timezone=${encodeURIComponent(localTimezone())}`, {
        token: authToken,
      }),

      apiRequest("/sessions/history?limit=25", {
        token: authToken,
      }),
    ]);

    setUser(me.user);
    setActive(activeResult.session);
    setReports(reportResult);
    setHistory(historyResult.sessions || []);
  }, []);

  const signInWithToken = useCallback(
    async (authToken) => {
      await refreshAll(authToken);

      await SecureStore.setItemAsync("greenhour_token", authToken);

      setToken(authToken);
      setScreen("home");
      setError("");
    },
    [refreshAll],
  );

  useEffect(() => {
    let alive = true;

    SecureStore.getItemAsync("greenhour_token").then(async (saved) => {
      if (!alive) return;

      if (!saved) {
        setScreen("login");
        return;
      }

      try {
        await refreshAll(saved);

        if (alive) {
          setToken(saved);
          setScreen("home");
        }
      } catch {
        await SecureStore.deleteItemAsync("greenhour_token");

        if (alive) {
          setScreen("login");
        }
      }
    });

    return () => {
      alive = false;
    };
  }, [refreshAll]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token) return undefined;

    const socket = io(SOCKET, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("work:updated", () => {
      refreshAll(token).catch(() => {});
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, refreshAll]);

  useEffect(() => {
    if (response?.type === "success") {
      const credential =
        response.authentication?.idToken || response.params?.id_token;

      if (!credential) {
        setError("Google did not return an ID token. Please try again.");
        return;
      }

      setBusy(true);

      apiRequest("/auth/google", {
        method: "POST",
        body: { credential },
      })
        .then((result) => signInWithToken(result.token))
        .catch((err) => setError(err.message))
        .finally(() => setBusy(false));
    }
  }, [response, signInWithToken]);

  useEffect(() => {
    if (!url) return;

    const match = url.match(/auth\/magic\/([^/?#]+)/);

    if (match?.[1]) {
      setBusy(true);

      apiRequest(`/auth/magic-login/${encodeURIComponent(match[1])}`, {
        method: "GET",
      })
        .then((result) => signInWithToken(result.token))
        .catch((err) => {
          setError(err.message);
          setScreen("login");
        })
        .finally(() => setBusy(false));
    }
  }, [url, signInWithToken]);

  const run = async (callback) => {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await callback();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitAuth = () =>
    run(async () => {
      if (screen === "register" && form.password !== form.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      const body =
        screen === "register"
          ? form
          : {
              identifier: form.identifier,
              password: form.password,
              rememberMe: true,
            };

      const result = await apiRequest(
        screen === "register" ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body,
        },
      );

      await signInWithToken(result.token);
    });

  const sendRecovery = () =>
    run(async () => {
      const result = await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: { email: form.email },
      });

      setNotice(result.message);
      setScreen("reset");
    });

  const resetPassword = () =>
    run(async () => {
      if (newPassword !== confirmNewPassword) {
        throw new Error("Passwords do not match.");
      }

      const result = await apiRequest("/auth/reset-password", {
        method: "POST",
        body: {
          email: form.email,
          code: recoveryCode,
          password: newPassword,
          confirmPassword: confirmNewPassword,
        },
      });

      setNotice(result.message);
      setScreen("login");

      setForm((old) => ({
        ...old,
        identifier: old.email,
        password: "",
      }));
    });

  const doAction = (path, body) =>
    run(async () => {
      await apiRequest(path, {
        method: "POST",
        body,
        token,
      });

      await refreshAll(token);
    });

  const stopTimer = () => {
    if (!note.trim()) {
      setError("Add a note before saving this session.");
      return;
    }

    run(async () => {
      await apiRequest("/sessions/stop", {
        method: "POST",
        body: { note: note.trim() },
        token,
      });

      setNote("");
      setStopVisible(false);

      await refreshAll(token);
    });
  };

  const logout = () =>
    run(async () => {
      await apiRequest("/auth/logout", {
        method: "POST",
        token,
      });

      await SecureStore.deleteItemAsync("greenhour_token");

      setProfileVisible(false);
      setToken(null);
      setUser(null);
      setScreen("login");
    });

  const elapsed = active
    ? (active.durationMs || 0) +
      (active.status === "running" && active.activeStartedAt
        ? Math.max(0, now - new Date(active.activeStartedAt).getTime())
        : 0)
    : 0;

  const greeting =
    new Date().getHours() < 12
      ? "Good morning"
      : new Date().getHours() < 18
        ? "Good afternoon"
        : "Good evening";

  const rawReportSeries =
    reportPeriod === "daily"
      ? (reports?.daily || []).slice(-7)
      : reportPeriod === "monthly"
        ? reports?.monthly || []
        : reports?.yearly || [];

  const todayReportKey = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const currentReportKey =
    reportPeriod === "daily"
      ? todayReportKey
      : reportPeriod === "monthly"
        ? todayReportKey.slice(0, 7)
        : todayReportKey.slice(0, 4);

  // IMPORTANT: liveIncrement must be declared before reportSeries.
  const liveIncrement =
    active?.status === "running" && reports?.generatedAt
      ? Math.max(0, now - new Date(reports.generatedAt).getTime())
      : 0;

  const reportSeries = rawReportSeries.map((item) => ({
    ...item,
    durationMs:
      (item.durationMs || 0) +
      ((reportPeriod === "daily"
        ? item.date
        : reportPeriod === "monthly"
          ? item.month
          : item.year) === currentReportKey
        ? liveIncrement
        : 0),
  }));

  const reportMax = Math.max(
    1,
    ...reportSeries.map((item) => item.durationMs || 0),
  );

  const reportLabel = (item) =>
    reportPeriod === "daily"
      ? String(item.date || "").slice(5)
      : reportPeriod === "monthly"
        ? item.month
        : item.year;

  const displaySummary = {
    ...(reports?.summary || {}),
    todayMs: (reports?.summary?.todayMs || 0) + liveIncrement,
    monthMs: (reports?.summary?.monthMs || 0) + liveIncrement,
    yearMs: (reports?.summary?.yearMs || 0) + liveIncrement,
    allTimeMs: (reports?.summary?.allTimeMs || 0) + liveIncrement,
  };

  const dateKeyFor = (value) => {
    const date = new Date(value);
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: localTimezone(),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );
    return `${values.year}-${values.month}-${values.day}`;
  };

  const openSummary = async (kind) => {
    setSummaryModal(kind);
    setSummaryLoading(kind !== "year");
    setSummarySessions([]);
    if (kind === "year") return;
    try {
      const first = await apiRequest("/sessions/history?page=1&limit=100", {
        token,
      });
      const pages = first.pagination?.pages || 1;
      const remaining = await Promise.all(
        Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
          apiRequest(`/sessions/history?page=${index + 2}&limit=100`, {
            token,
          }),
        ),
      );
      const completed = [        ...(first.sessions || []),
        ...remaining.flatMap((page) => page.sessions || []),
      ];
      const currentKey = dateKeyFor(Date.now());
      const periodStart =
        kind === "today" ? currentKey : `${currentKey.slice(0, 7)}-01`;
      const periodEnd =
        kind === "today"
          ? currentKey
          : `${currentKey.slice(0, 7)}-${String(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()).padStart(2, "0")}`;
      const touchesPeriod = (session) => {
        const intervals = [...(session.segments || [])];
        if (session.status === "running" && session.activeStartedAt) {
          intervals.push({
            startedAt: session.activeStartedAt,
            endedAt: new Date(),
          });
        }
        if (!intervals.length)
          intervals.push({
            startedAt: session.startedAt,
            endedAt: session.endedAt || session.startedAt,
          });
        return intervals.some((segment) => {
          const from = dateKeyFor(segment.startedAt);
          const to = dateKeyFor(segment.endedAt || Date.now());
          return from <= periodEnd && to >= periodStart;
        });
      };
      const selected = completed.filter(touchesPeriod);
      if (
        active &&
        (active.status === "running" || active.status === "paused") &&
        touchesPeriod(active)
      ) {
        selected.unshift({
          ...active,
          _id: active._id || "active-session",
          note:
            active.note ||
            (active.status === "paused"
              ? "Paused work session"
              : "Currently running"),
          durationMs: elapsed,
          __active: true,
        });
      }
      setSummarySessions(selected);
    } catch (err) {
      setError(err.message || "Could not load session details.");
      setSummaryModal(null);
    } finally {
      setSummaryLoading(false);
    }
  };

  const summaryTotal =
    summaryModal === "today" ? displaySummary.todayMs : displaySummary.monthMs;
  const yearKey = String(new Date().getFullYear());
  const yearMonths = (reports?.monthly || []).filter((item) =>
    String(item.month).startsWith(yearKey),
  );
  const yearTotal = yearMonths.reduce(
    (total, item) => total + (item.durationMs || 0),
    0,
  );

  if (screen === "loading") {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={C.accent} />
        <Text style={styles.muted}>Preparing your workspace…</Text>
      </SafeAreaView>
    );
  }
  if (screen !== "home") {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" backgroundColor={C.header} />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
          style={styles.authWrap}
        >
          <ScrollView
            contentContainerStyle={styles.authContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === "ios" ? "interactive" : "on-drag"
            }
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          >
            <View style={styles.brandRow}>
              <Image
                source={require("./assets/clock-mark.png")}
                style={styles.brandIconImage}
                resizeMode="contain"
              />
              <Text style={styles.brandText}>Green Hour</Text>
            </View>

            <Text style={styles.authTitle}>
              {screen === "register"
                ? "Start with intention."
                : screen === "forgot" || screen === "reset"
                  ? "Account recovery."
                  : "Make every hour count."}
            </Text>

            <Text style={styles.authSub}>
              {screen === "register"
                ? "Create an account and understand your time."
                : screen === "forgot" || screen === "reset"
                  ? "A secure way back into your account."
                  : "Sign in and pick up right where you left off."}
            </Text>

            {error ? <Text style={styles.errorBox}>{error}</Text> : null}

            {notice ? <Text style={styles.noticeBox}>{notice}</Text> : null}

            {screen === "register" ? (
              <>
                <Field
                  label="FULL NAME"
                  value={form.name}
                  onChangeText={(v) => setForm({ ...form, name: v })}
                  placeholder="Your name"
                  autoCapitalize="words"
                />

                <Field
                  label="USERNAME"
                  value={form.username}
                  onChangeText={(v) => setForm({ ...form, username: v })}
                  placeholder="your_username"
                />

                <Field
                  label="EMAIL"
                  value={form.email}
                  onChangeText={(v) => setForm({ ...form, email: v })}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                />

                <Field
                  label="PASSWORD"
                  value={form.password}
                  onChangeText={(v) => setForm({ ...form, password: v })}
                  placeholder="At least 6 characters"
                  secureTextEntry
                />

                <Field
                  label="CONFIRM PASSWORD"
                  value={form.confirmPassword}
                  onChangeText={(v) => setForm({ ...form, confirmPassword: v })}
                  placeholder="Enter password again"
                  secureTextEntry
                />

                <Button
                  title="Create account →"
                  onPress={submitAuth}
                  disabled={busy}
                />

                <GoogleAuthButton
                  onPress={() => promptAsync()}
                  disabled={!request || busy}
                />

                <Button
                  title="Already have an account? Sign in"
                  secondary
                  onPress={() => {
                    setScreen("login");
                    setError("");
                  }}
                />
              </>
            ) : null}

            {screen === "login" ? (
              <>
                <Field
                  label="EMAIL OR USERNAME"
                  value={form.identifier}
                  onChangeText={(v) => setForm({ ...form, identifier: v })}
                  placeholder="you@example.com"
                />

                <Field
                  label="PASSWORD"
                  value={form.password}
                  onChangeText={(v) => setForm({ ...form, password: v })}
                  placeholder="Your password"
                  secureTextEntry
                />

                <Button
                  title="Sign in →"
                  onPress={submitAuth}
                  disabled={busy}
                />

                <GoogleAuthButton
                  onPress={() => promptAsync()}
                  disabled={!request || busy}
                />

                <Button
                  title="Forgot password?"
                  secondary
                  onPress={() => {
                    setScreen("forgot");
                    setError("");
                  }}
                />

                <Button
                  title="Create a new account"
                  secondary
                  onPress={() => {
                    setScreen("register");
                    setError("");
                  }}
                />
              </>
            ) : null}

            {screen === "forgot" ? (
              <>
                <Field
                  label="ACCOUNT EMAIL"
                  value={form.email}
                  onChangeText={(v) => setForm({ ...form, email: v })}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                />

                <Button
                  title="Send recovery email →"
                  onPress={sendRecovery}
                  disabled={busy}
                />

                <Button
                  title="Back to sign in"
                  secondary
                  onPress={() => setScreen("login")}
                />
              </>
            ) : null}

            {screen === "reset" ? (
              <>
                <Field
                  label="6-DIGIT CODE"
                  value={recoveryCode}
                  onChangeText={(v) =>
                    setRecoveryCode(v.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  keyboardType="number-pad"
                />

                <Field
                  label="NEW PASSWORD"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="At least 6 characters"
                  secureTextEntry
                />

                <Field
                  label="CONFIRM NEW PASSWORD"
                  value={confirmNewPassword}
                  onChangeText={setConfirmNewPassword}
                  placeholder="Enter password again"
                  secureTextEntry
                />

                <Button
                  title="Update password →"
                  onPress={resetPassword}
                  disabled={busy}
                />

                <Text style={styles.muted}>
                  The recovery code and sign-in link expire after 5 minutes.
                </Text>
              </>
            ) : null}

            {busy ? (
              <ActivityIndicator color={C.accent} style={{ marginTop: 10 }} />
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.header} />

      <View style={styles.header}>
        <View style={[styles.brandRow, styles.headerBrandRow]}>
          <Image
            source={require("./assets/clock-mark.png")}
            style={styles.brandIconImage}
            resizeMode="contain"
          />
          <Text style={styles.brandText}>Green Hour</Text>
        </View>

        <Pressable
          onPress={() => setProfileVisible(true)}
          style={styles.profileTrigger}
          accessibilityRole="button"
          accessibilityLabel="Open account menu"
        >
          <View style={styles.profileAvatar}>
            <Text style={styles.profileAvatarText}>
              {user?.name?.charAt(0)?.toUpperCase() || "G"}
            </Text>
          </View>
          <View style={styles.profileTriggerText}>
            <Text style={styles.profileName} numberOfLines={1}>
              {user?.name || user?.username || "Your account"}
            </Text>
            <Text style={styles.profileCaption}>ACCOUNT</Text>
          </View>
          <Text style={styles.profileChevron}>⌄</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal={false}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.homeContent}
        refreshControl={
          <RefreshControl
            refreshing={busy}
            onRefresh={() => refreshAll(token)}
            tintColor={C.accent}
          />
        }
      >
        <Text style={styles.eyebrow}>PERSONAL TIME OVERVIEW</Text>

        <Text style={styles.greeting}>
          {greeting}, {user?.name?.split(" ")[0] || "there"}.
        </Text>

        {/* <Text style={styles.muted}>
          A little progress, consistently made, adds up.
        </Text> */}

        <View style={styles.statsGrid}>
          <Pressable
            accessibilityRole="button"
            onPress={() => openSummary("today")}
            style={[styles.stat, styles.statToday]}
          >
            <Text style={[styles.statLabel, { color: C.mint }]}>
              TODAY'S TIME
            </Text>
            <Text style={styles.statValue}>
              {duration(displaySummary.todayMs)}
            </Text>
            <Text style={styles.statHint}>
              {reports?.summary?.todayCount || 0} work sessions
            </Text>
            <Text style={styles.statTap}>TODAY'S WORK ↗</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => openSummary("month")}
            style={[styles.stat, styles.statMonth]}
          >
            <Text style={[styles.statLabel, { color: C.blue }]}>
              THIS MONTH
            </Text>
            <Text style={styles.statValue}>
              {duration(displaySummary.monthMs)}
            </Text>
            <Text style={styles.statHint}>
              {reports?.summary?.monthCount || 0} work sessions
            </Text>
            <Text style={styles.statTap}>MONTHLY WORK ↗</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => openSummary("year")}
            style={[styles.stat, styles.statYear]}
          >
            <Text style={[styles.statLabel, { color: C.amber }]}>
              THIS YEAR
            </Text>
            <Text style={styles.statValue}>
              {duration(displaySummary.yearMs)}
            </Text>
            <Text style={styles.statHint}>
              {reports?.summary?.yearCount || 0} work sessions
            </Text>
            <Text style={styles.statTap}>MONTHLY BREAKDOWN ↗</Text>
          </Pressable>

          <View style={[styles.stat, styles.statAllTime]}>
            <Text style={styles.statLabel}>ALL TIME</Text>
            <Text style={styles.statValue}>
              {duration(displaySummary.allTimeMs)}
            </Text>            <Text style={styles.statHint}>
              {reports?.summary?.allTimeCount || 0} saved work sessions
            </Text>
          </View>
        </View>
        <View style={styles.timerCard}>
          <Text style={styles.eyebrow}>FOCUS SESSION</Text>

          <Text style={styles.timerTitle}>Time, well spent.</Text>

          <Text style={styles.timer}>{duration(elapsed, true)}</Text>

          <Text style={styles.muted}>
            {active?.status === "running"
              ? "Your time is being recorded."
              : active?.status === "paused"
                ? "Paused. Resume when ready."
                : "Start a session when you're ready."}
          </Text>

          {!active ? (
            <Button
              title="▶  Start session"
              onPress={() =>
                doAction("/sessions/start", {
                  timezone: localTimezone(),
                })
              }
              disabled={busy}
            />
          ) : null}

          {active?.status === "running" ? (
            <View style={styles.actionRow}>
              <Button
                title="Ⅱ  Pause"
                secondary
                onPress={() => doAction("/sessions/pause")}
                disabled={busy}
              />

              <Button
                title="■  End session"
                onPress={() => {
                  setStopVisible(true);
                  setError("");
                }}
                disabled={busy}
              />
            </View>
          ) : null}

          {active?.status === "paused" ? (
            <View style={styles.actionRow}>
              <Button
                title="▶  Resume"
                onPress={() => doAction("/sessions/resume")}
                disabled={busy}
              />

              <Button
                title="■  End session"
                secondary
                onPress={() => setStopVisible(true)}
                disabled={busy}
              />
            </View>
          ) : null}

          <Text style={styles.timerFoot}>
            Server timer keeps running when the app is closed.
          </Text>
        </View>

        <View style={styles.reportCard}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Time reports</Text>
            <Text style={styles.sectionMeta}>YOUR ACTIVITY</Text>
          </View>

          <View style={styles.periodRow}>
            {["daily", "monthly", "yearly"].map((period) => (
              <Pressable
                key={period}
                onPress={() => setReportPeriod(period)}
                style={[
                  styles.periodButton,
                  reportPeriod === period && styles.periodButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.periodText,
                    reportPeriod === period && styles.periodTextActive,
                  ]}
                >
                  {period.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          {reportSeries.map((item) => (
            <View key={reportLabel(item)} style={styles.reportLine}>
              <Text style={styles.reportDate}>{reportLabel(item)}</Text>

              <View style={styles.reportTrack}>
                <View
                  style={[
                    styles.reportFill,
                    {
                      width: `${Math.max(
                        item.durationMs ? 2 : 0,
                        (item.durationMs / reportMax) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>

              <Text style={styles.reportTime}>{duration(item.durationMs)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Recent work history</Text>

          <Text style={styles.sectionMeta}>{history.length} RECORDS</Text>
        </View>

        {history.length ? (
          history.slice(0, 12).map((item) => (
            <View style={styles.historyItem} key={item._id}>
              <View style={{ flex: 1 }}>
                <Text style={styles.historyNote}>
                  {item.note || "Work session"}
                </Text>

                <Text style={styles.historyDate}>
                  {new Date(item.startedAt).toLocaleString()}
                </Text>
              </View>

              <Text style={styles.historyDuration}>
                {duration(item.durationMs)}
              </Text>
            </View>
          ))
        ) : (
          <View style={styles.empty}>
            <Text style={styles.muted}>
              Your saved work sessions will appear here.
            </Text>
          </View>
        )}

        <View style={styles.footer}>
          <View style={styles.footerBrand}>
            <Text style={styles.footerBrandTitle}>Green Hour</Text>
            <Text style={styles.footerTagline}>
              Track your time. Understand your progress.
            </Text>
            <Text style={styles.footerCopyright}>
              © {new Date().getFullYear()} Green Hour. All rights reserved.
            </Text>
          </View>
          <Pressable
            onPress={() => Linking.openURL(WEBSITE_URL)}
            style={styles.footerWebsiteButton}
            accessibilityRole="link"
            accessibilityLabel="Open Green Hour website"
          >
            <Text style={styles.footerWebsiteButtonText}>Visit website ↗</Text>
          </Pressable>
          <View style={styles.footerMetaRow}>
            <View style={styles.footerDeveloper}>
              <Text style={styles.footerLabel}>DEVELOPED BY</Text>
              <Text style={styles.footerDeveloperName}>Md. Abdur Rab</Text>
            </View>
            <View style={styles.footerConnect}>
              <Text style={styles.footerLabel}>CONNECT</Text>
              <View style={styles.footerLinks}>
                <Pressable
                  onPress={() =>
                    Linking.openURL("https://github.com/abdurrab70")
                  }
                  style={styles.footerIconButton}
                  accessibilityRole="link"
                  accessibilityLabel="GitHub"
                  hitSlop={6}
                >
                  <Image
                    source={require("./assets/github-mark.png")}
                    style={styles.footerGithubIcon}
                    resizeMode="contain"
                  />
                </Pressable>
                <Pressable
                  disabled={!process.env.EXPO_PUBLIC_DEVELOPER_EMAIL}
                  onPress={() =>
                    Linking.openURL(
                      `mailto:${process.env.EXPO_PUBLIC_DEVELOPER_EMAIL}`,
                    )
                  }
                  style={[
                    styles.footerIconButton,
                    !process.env.EXPO_PUBLIC_DEVELOPER_EMAIL &&
                      styles.footerLinkDisabled,
                  ]}
                  accessibilityRole="link"
                  accessibilityLabel="Email"
                  hitSlop={6}
                >
                  <View style={styles.footerEmailIcon}>
                    <View style={styles.footerEmailFlapLeft} />
                    <View style={styles.footerEmailFlapRight} />
                  </View>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={profileVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.profileModalCard}>
            <View style={styles.profileModalTop}>
              <View style={styles.profileModalAvatar}>
                <Text style={styles.profileModalAvatarText}>
                  {user?.name?.charAt(0)?.toUpperCase() || "G"}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileModalTitle}>Your account</Text>
                <Text style={styles.profileModalSubtitle}>
                  Manage your Green Hour session
                </Text>
              </View>
              <Pressable
                onPress={() => setProfileVisible(false)}
                style={styles.closeButton}
                accessibilityLabel="Close account menu"
              >
                <Text style={styles.closeButtonText}>×</Text>
              </Pressable>
            </View>
            <View style={styles.profileDetails}>
              <Text style={styles.profileDetailLabel}>SIGNED IN AS</Text>
              <Text style={styles.profileDetailValue}>
                {user?.name || user?.username || "Green Hour user"}
              </Text>
              {!!user?.email && (
                <Text style={styles.profileDetailSecondary}>{user.email}</Text>
              )}
            </View>
            <Pressable
              onPress={logout}
              disabled={busy}
              style={[styles.profileSignOut, busy && styles.disabled]}
            >
              <Text style={styles.profileSignOutText}>
                {busy ? "Signing out…" : "Sign out"}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(summaryModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setSummaryModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.summaryModalCard]}>
            <View style={styles.summaryModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eyebrow}>WORK SUMMARY</Text>
                <Text style={styles.sectionTitle}>
                  {summaryModal === "today"
                    ? "Today's work"
                    : summaryModal === "month"
                      ? "This month's work"
                      : "Yearly breakdown"}
                </Text>
              </View>
              <Pressable
                onPress={() => setSummaryModal(null)}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </Pressable>
            </View>

            {summaryModal === "year" ? (
              <ScrollView
                style={styles.summaryList}
                showsVerticalScrollIndicator={false}
              >
                {yearMonths.length ? (
                  yearMonths.map((item) => (
                    <View key={item.month} style={styles.monthSummaryRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyNote}>
                          {new Date(
                            `${item.month}-02T12:00:00`,
                          ).toLocaleDateString(undefined, { month: "long" })}
                        </Text>
                        <View style={styles.reportTrack}>
                          <View
                            style={[
                              styles.reportFill,
                              {
                                width: `${Math.max(0, (item.durationMs / Math.max(1, ...yearMonths.map((entry) => entry.durationMs || 0))) * 100)}%`,
                                backgroundColor: C.amber,
                              },
                            ]}
                          />
                        </View>
                      </View>
                      <Text style={styles.historyDuration}>
                        {duration(item.durationMs)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.muted}>
                    No monthly work recorded yet this year.
                  </Text>
                )}
                <View style={styles.summaryTotalRow}>
                  <Text style={styles.summaryTotalLabel}>YEAR TOTAL</Text>
                  <Text style={styles.summaryTotalValue}>
                    {duration(yearTotal)}
                  </Text>
                </View>
              </ScrollView>
            ) : (
              <>
                {summaryLoading ? (
                  <ActivityIndicator
                    color={C.accent}
                    style={{ marginVertical: 28 }}
                  />
                ) : (
                  <ScrollView
                    style={styles.summaryList}
                    showsVerticalScrollIndicator={false}
                  >
                    {summarySessions.length ? (
                      summarySessions.map((session) => (
                        <View
                          key={session._id}
                          style={styles.summarySessionRow}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.historyNote}>
                              {session.note || "Work session"}
                            </Text>
                            <Text style={styles.historyDate}>
                              {new Date(session.startedAt).toLocaleString()}{" "}
                              {session.__active ? "· IN PROGRESS" : ""}
                            </Text>
                          </View>
                          <Text style={styles.historyDuration}>
                            {duration(session.durationMs)}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.muted}>
                        No work sessions recorded for this period.
                      </Text>
                    )}
                  </ScrollView>
                )}
                <View style={styles.summaryTotalRow}>
                  <Text style={styles.summaryTotalLabel}>
                    {summaryModal === "today"
                      ? "TOTAL TODAY"
                      : "TOTAL THIS MONTH"}
                  </Text>
                  <Text style={styles.summaryTotalValue}>                    {duration(summaryTotal)}
                  </Text>
                </View>
              </>
            )}
            <Button
              title="Close"
              secondary
              onPress={() => setSummaryModal(null)}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={stopVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStopVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.eyebrow}>SAVE WORK SESSION</Text>

            <Text style={styles.sectionTitle}>What did you work on?</Text>

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Write a short note…"
              placeholderTextColor={C.muted}
              multiline
              maxLength={1000}
              style={styles.noteInput}
            />

            <View style={styles.actionRow}>
              <Button
                title="Cancel"
                secondary
                onPress={() => setStopVisible(false)}
              />

              <Button
                title="Save session"
                onPress={stopTimer}
                disabled={busy || !note.trim()}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.app,
    overflow: "hidden",
  },

  center: {
    flex: 1,
    backgroundColor: C.app,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  authWrap: {
    flex: 1,
  },

  authContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 28,
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 27,
  },

  brandIconImage: {
    width: 42,
    height: 42,
  },

  headerBrandRow: {
    marginBottom: 0,
  },

  brandText: {
    color: C.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.5,
  },

  eyebrow: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.8,
    marginBottom: 10,
  },

  authTitle: {
    color: C.text,
    fontSize: 26,
    fontWeight: "600",
    letterSpacing: -1.2,
    marginBottom: 7,
  },

  authSub: {
    color: C.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 19,
  },

  field: {
    marginBottom: 12,
  },

  fieldLabel: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 8,
  },

  input: {
    height: 47,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    color: C.text,
    fontSize: 13,
  },

  button: {
    minHeight: 46,
    paddingHorizontal: 13,
    backgroundColor: C.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },

  googleAuthButton: {
    minHeight: 46,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
    marginTop: 10,
  },

  googleLetter: {
    color: "#4285F4",
    fontSize: 19,
    fontWeight: "900",
  },

  googleAuthText: {
    color: C.text,
    fontSize: 12,
    fontWeight: "700",
  },

  buttonText: {
    color: C.app,
    fontSize: 12,
    fontWeight: "700",
  },

  buttonSecondary: {
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "transparent",
  },

  buttonSecondaryText: {
    color: C.text,
  },

  disabled: {
    opacity: 0.5,
  },

  errorBox: {
    backgroundColor: "#432F34",
    color: "#F0C4C4",
    padding: 12,
    fontSize: 12,
    marginBottom: 14,
  },

  noticeBox: {
    backgroundColor: "#2B3A3D",
    color: C.accent,
    padding: 12,
    fontSize: 12,
    marginBottom: 14,
  },

  muted: {
    color: C.secondary,
    fontSize: 12,
    lineHeight: 18,
  },

  header: {
    minHeight: 64,
    paddingHorizontal: 16,
    backgroundColor: C.header,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerAction: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  profileTrigger: {
    maxWidth: "52%",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  profileAvatar: {
    width: 29,
    height: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.raised,
  },
  profileAvatarText: { color: C.accent, fontSize: 13, fontWeight: "800" },
  profileTriggerText: { flexShrink: 1, gap: 2 },
  profileName: { color: C.text, fontSize: 12, fontWeight: "700" },
  profileCaption: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  profileChevron: { color: C.secondary, fontSize: 17, marginLeft: 2 },
  profileModalCard: {
    width: "100%",
    maxWidth: 420,
    padding: 20,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  profileModalTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  profileModalAvatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.raised,
  },
  profileModalAvatarText: { color: C.accent, fontSize: 19, fontWeight: "800" },
  profileModalTitle: { color: C.text, fontSize: 17, fontWeight: "700" },
  profileModalSubtitle: { color: C.secondary, fontSize: 12, marginTop: 3 },
  profileDetails: {
    paddingVertical: 15,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.line,
    gap: 6,
  },
  profileDetailLabel: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  profileDetailValue: { color: C.text, fontSize: 14, fontWeight: "600" },
  profileDetailSecondary: { color: C.secondary, fontSize: 12 },
  profileSignOut: {
    minHeight: 45,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#A86D72",
    backgroundColor: "#70484D",
  },
  profileSignOutText: { color: "#FFF1F1", fontSize: 13, fontWeight: "700" },

  homeContent: {
    alignSelf: "stretch",
    paddingHorizontal: 18,
    paddingTop: 27,
    paddingBottom: 0,
  },

  greeting: {
    color: C.text,
    fontSize: 23,
    fontWeight: "600",
    letterSpacing: -1.1,
    marginBottom: 6,
  },

  statsGrid: {
    alignSelf: "stretch",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 0,
    rowGap: 8,
    marginTop: 22,
    marginBottom: 10,
  },

  stat: {
    width: "48%",
    minHeight: 122,
    padding: 12,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    marginBottom: 0,
    justifyContent: "space-between",
  },
  statToday: { borderTopWidth: 2, borderTopColor: C.mint },
  statMonth: { borderTopWidth: 2, borderTopColor: C.blue },
  statYear: { borderTopWidth: 2, borderTopColor: C.amber },
  statAllTime: { borderTopWidth: 2, borderTopColor: "#9299A4" },
  statTap: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginTop: 8,
  },

  statLabel: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },

  statValue: {
    color: C.text,
    fontSize: 19,
    fontWeight: "600",
    letterSpacing: -0.7,
    marginTop: 14,
  },

  statHint: {
    color: C.secondary,
    fontSize: 12,
    marginTop: 4,
  },

  timerCard: {
    padding: 18,
    marginTop: 3,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },

  reportCard: {
    padding: 16,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },

  periodRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    marginTop: 9,
    marginBottom: 11,
  },

  periodButton: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },

  periodButtonActive: {
    borderBottomColor: C.accent,
  },

  periodText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },

  periodTextActive: {
    color: C.accent,
  },

  reportLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 7,
  },

  reportDate: {
    width: 44,
    color: C.secondary,
    fontSize: 12,
  },

  reportTrack: {
    flex: 1,
    height: 7,
    backgroundColor: C.raised,
  },

  reportFill: {
    height: 7,
    backgroundColor: C.accent,
  },

  reportTime: {
    width: 55,
    textAlign: "right",
    color: C.text,
    fontSize: 12,
    fontWeight: "700",
  },

  timerTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: "600",
  },

  timer: {
    color: C.accent,
    fontSize: 43,
    fontWeight: "500",
    letterSpacing: -2.2,
    marginTop: 29,
    marginBottom: 5,
    fontVariant: ["tabular-nums"],
  },

  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 17,
  },

  timerFoot: {
    color: C.muted,
    fontSize: 12,
    marginTop: 17,
  },

  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: "600",
  },

  sectionMeta: {
    color: C.muted,
    fontSize: 12,
    letterSpacing: 1,
  },

  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    gap: 10,
  },

  historyNote: {
    color: C.text,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 5,
  },

  historyDate: {
    color: C.muted,
    fontSize: 13,
  },

  historyDuration: {
    color: C.accent,
    fontSize: 13,
    fontWeight: "800",
  },

  empty: {
    paddingVertical: 28,
    alignItems: "center",
    backgroundColor: C.card,
  },

  footer: {
    marginTop: 28,
    marginHorizontal: -18,
    paddingHorizontal: 18,
    paddingVertical: 22,
    backgroundColor: C.header,
    borderTopWidth: 1,
    borderTopColor: C.line,
    gap: 18,
  },
  footerWebsiteButton: {
    alignSelf: "flex-start",
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: C.line,
    marginTop: 14,
    marginBottom: 14,
  },
  footerWebsiteButtonText: {
    color: C.accent,
    fontSize: 11,
    fontWeight: "700",
  },
  footerMetaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    columnGap: 12,
  },
  footerBrand: { gap: 5 },
  footerBrandTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
  footerTagline: { color: C.secondary, fontSize: 12, lineHeight: 18 },
  footerCopyright: { color: C.muted, fontSize: 11, marginTop: 3 },
  footerDeveloper: { flex: 1, minWidth: 0, gap: 6 },
  footerLabel: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  footerDeveloperName: { color: C.text, fontSize: 13, fontWeight: "600" },
  footerConnect: { flex: 1, minWidth: 0, gap: 8, alignItems: "flex-start" },
  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  footerIconButton: {
    width: 42,
    height: 42,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.raised,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  footerGithubIcon: {
    width: 20,
    height: 20,
  },
  footerLinkDisabled: { opacity: 0.45 },
  footerEmailIcon: {
    width: 20,
    height: 15,
    borderWidth: 1.7,
    borderColor: C.text,
    borderRadius: 3,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  footerEmailFlapLeft: {
    position: "absolute",
    width: 12,
    height: 12,
    top: -7,
    left: 1,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: C.text,
    transform: [{ rotate: "45deg" }],
  },
  footerEmailFlapRight: {
    position: "absolute",
    width: 12,
    height: 12,
    top: -7,
    right: 1,
    borderLeftWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: C.text,
    transform: [{ rotate: "-45deg" }],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#0009",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  modalCard: {
    width: "100%",
    padding: 19,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },

  summaryModalCard: {
    maxHeight: "82%",
    padding: 17,
  },
  summaryModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  closeButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.raised,
  },
  closeButtonText: { color: C.text, fontSize: 24, lineHeight: 26 },
  summaryList: { flexGrow: 0, marginBottom: 10 },
  summarySessionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  monthSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  summaryTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
    marginTop: 4,
  },
  summaryTotalLabel: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  summaryTotalValue: { color: C.mint, fontSize: 17, fontWeight: "800" },

  noteInput: {
    minHeight: 110,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.raised,
    color: C.text,
    padding: 12,
    marginTop: 15,
    fontSize: 12,
  },
});