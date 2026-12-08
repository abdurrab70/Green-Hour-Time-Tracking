# Green Hour

**Track your time. Understand your progress.**

Green Hour is a personal work-time tracker with a React web app, a React Native (Expo) mobile app, and one shared Express/MongoDB API.

## Included

- Email/username + password registration and sign-in
- Google sign-in (web and Expo mobile ID-token verification)
- Password recovery email with a 6-digit code and a one-time direct sign-in link; both expire after 5 minutes
- Server-authoritative timer: start, pause, resume, and stop
- A note is required when a work session is stopped and saved
- One active/paused timer per account
- Daily, monthly, yearly, and all-time summaries
- Work history with delete action
- Socket.IO notifications to refresh other signed-in clients after work-session changes
- Same MongoDB account and records for web and mobile
- Mobile auth token stored with Expo SecureStore

## Project structure

```text
Green-Hour-Time-Tracking/
├── backend/       Express API, MongoDB models, auth, timer, reports, Socket.IO
├── frontend/      React + Vite web application
└── mobile/        React Native + Expo application
```

## 1. Backend setup

```bash
cd backend
pnpm install
```

On Windows PowerShell, copy the template with `Copy-Item .env.example .env` (run this inside `backend`). On macOS/Linux, use `cp .env.example .env`. Then fill in:

- `MONGODB_URI`
- `JWT_SECRET` (generate one with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`)
- `CLIENT_URL` (web origin; comma-separate additional allowed origins)
- `GOOGLE_CLIENT_ID` and, for native clients, the iOS/Android client IDs
- SMTP values (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) to send welcome and recovery emails
- `APP_BASE_URL` for the web magic-link redirect
- `MOBILE_SCHEME` for the app deep link scheme (default: `greenhour`)

Start the API:

```bash
pnpm dev
```

Health check: `http://localhost:5000/api/health`

## 2. Web setup

```bash
cd frontend
pnpm install
```

Copy `frontend/.env.example` to `frontend/.env.local` (`Copy-Item .env.example .env.local` in PowerShell) and set:

- `VITE_API_URL=http://localhost:5000/api`
- `VITE_SOCKET_URL=http://localhost:5000`
- `VITE_GOOGLE_CLIENT_ID` (same web OAuth client ID configured on the backend)

Start the web app:

```bash
pnpm dev
```

## 3. Mobile setup

```bash
cd mobile
pnpm install
```

Copy `mobile/.env.example` to `mobile/.env` (`Copy-Item .env.example .env` in PowerShell) and set the API and Socket.IO URLs. For a physical phone, use the computer's LAN IP address instead of `localhost`. Android emulator commonly uses `10.0.2.2` to reach the host machine.

Set the Google web, iOS, and Android client IDs. The backend must include the matching IDs in its Google audience configuration. The web client ID must match `VITE_GOOGLE_CLIENT_ID`; register the web origin in Google Cloud Console and configure the native app package/bundle IDs for mobile clients.

Start Expo:

```bash
pnpm start
```

The Expo app uses the same API and MongoDB database as the web app. It stores the bearer session token using `expo-secure-store`.

## SMTP email setup (Gmail)

The backend sends a branded welcome email after a new password-based or Google signup. Password recovery sends a branded email containing a 6-digit reset code and a one-time direct sign-in link. Both recovery methods expire after five minutes; the direct link can only be used once.

For Gmail SMTP:

1. Sign in to the Gmail account that will send Green Hour emails.
2. Enable 2-Step Verification in the Google Account security settings.
3. Open Google Account → Security → App passwords and create an app password (for example, name it `Green Hour API`).
4. Copy the generated 16-character app password into `SMTP_PASS` in `backend/.env` (remove spaces). Do not use your normal Gmail password.
5. Set `SMTP_USER` to that Gmail address and `EMAIL_FROM` to `Green Hour <that-address@gmail.com>`.
6. Use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, and `SMTP_SECURE=true`.
7. Set `APP_BASE_URL` to the exact deployed web-app origin, such as `https://your-web-app.example`, so the sign-in link returns to the correct website.

If Google does not offer App passwords for the account (for example, due to Workspace policy or account security restrictions), use an SMTP provider that supports authenticated SMTP and enter that provider's host, port, username, and password instead. Keep `backend/.env` private and never commit it.

The API health endpoint reports `SMTP configured` when the required SMTP environment values are present; this checks configuration values, not live SMTP authentication. The first real email send verifies the credentials with the provider.

## Authentication and recovery

The browser uses an HTTP-only cookie. The mobile app sends a bearer token and stores it in SecureStore. Google sign-in sends a Google ID token to the backend; Google credentials are never stored in the database. Signup continues even if the welcome email provider is temporarily unavailable; the backend logs the email delivery failure without interrupting account creation. Recovery requests require a working SMTP provider.

## Timer behavior

Timer state is stored in MongoDB using timestamps. The client interval only refreshes the visible clock; it does not own the timer. Closing the browser or app does not stop a running session. Pausing closes the current timed segment; resuming starts another segment. Stopping requires a note and permanently completes the session. Reports split timed segments across local calendar-day boundaries using the selected timezone.

## Important deployment notes

- Deploy the backend with `NODE_ENV=production`, a strong `JWT_SECRET`, MongoDB URI, Google IDs, and SMTP configuration.
- Set `CLIENT_URL` to the exact web origin(s), including scheme.
- For cross-site production cookies, HTTPS is required.
- Set the web `VITE_API_URL` and `VITE_SOCKET_URL` to the deployed API.
- Set `APP_BASE_URL` to the deployed web app so email sign-in links return to the right site.
- Configure OAuth authorized origins and redirect/client IDs in Google Cloud Console. For Android Expo AuthSession, keep the Android package `com.greenhour.app`, its EAS keystore SHA-1, the enabled custom URI scheme option, and the `com.greenhour.app:/oauthredirect` deep link in sync.
- Use HTTPS in production and keep all `.env` files out of version control.

## API routes

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Password sign-in |
| POST | `/api/auth/google` | Google sign-in |
| POST | `/api/auth/forgot-password` | Send recovery email |
| POST | `/api/auth/reset-password` | Reset using email + code |
| GET | `/api/auth/magic-login/:token` | One-time direct sign-in |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/sessions/active` | Current active/paused timer |
| POST | `/api/sessions/start` | Start timer |
| POST | `/api/sessions/pause` | Pause timer |
| POST | `/api/sessions/resume` | Resume timer |
| POST | `/api/sessions/stop` | Stop and save note |
| GET | `/api/sessions/history` | Completed work history |
| GET | `/api/reports` | Daily/monthly/yearly summaries |

## Color system

- App: `#22262E`
- Header/footer: `#1F232B`
- Card: `#292E38`
- Elevated surface: `#323845`
- Primary text: `#D8DEE9`
- Secondary text: `#A0A9B8`
- Accent: `#B9C9CD`

The interface uses square corners (no border radius).


## Production deployment

See [DEPLOYMENT-GUIDE.md](./DEPLOYMENT-GUIDE.md) for local environment setup, Render backend deployment, Vercel web deployment, Android APK builds, GitHub Releases, and production testing. The guide also explains how to configure the website's APK download link and the mobile app's website link.


### Developer Gmail link

The footer Gmail icon opens a new Gmail compose window addressed to `cse.abdur.rab@gmail.com`. The user writes and sends the message from their own Gmail account; no SMTP or frontend email environment variable is required for this link.
