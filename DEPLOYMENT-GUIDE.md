# Green Hour — Local & Production Deployment

This repository contains three independent apps:

- `backend/` — Express + MongoDB + Socket.IO (Render)
- `frontend/` — React + Vite (Vercel)
- `mobile/` — Expo React Native Android app (EAS Build; APK distribution)

Do not commit `.env`, `.env.local`, secrets, keystores, or service credentials.

## 0. Security before first push

The previously supplied archive contained a real MongoDB URI credential and JWT secret inside `backend/.env.example`. They have been removed from this version. **Rotate the MongoDB database user's password in Atlas and generate a new JWT secret before deployment.** If the old values were ever pushed to GitHub, remove them from repository history as well; deleting the current file alone does not erase Git history.

Generate a new JWT secret locally:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## 1. Local development

Use Node.js 22 LTS and pnpm.

### Backend

```powershell
cd backend
pnpm install
Copy-Item .env.example .env
pnpm dev
```

Set `MONGODB_URI` to your local MongoDB or Atlas URI and `JWT_SECRET` to a new random value. The default local API is `http://localhost:5000`; health check: `http://localhost:5000/api/health`.

### Web

```powershell
cd frontend
pnpm install
Copy-Item .env.example .env.local
pnpm dev
```

Defaults target `http://localhost:5000/api` and `http://localhost:5000` for Socket.IO. Set the Google web client ID if Google login is being tested.

### Mobile

```powershell
cd mobile
pnpm install
Copy-Item .env.example .env
pnpm start
```

The supplied mobile defaults target the Android emulator (`10.0.2.2`). For a physical phone, replace both API and Socket.IO URLs with the computer's LAN IPv4 address, for example `http://192.168.1.20:5000` (use your actual address). Set `EXPO_PUBLIC_WEBSITE_URL` to the local web URL reachable from the phone, such as `http://192.168.1.20:5173`.

## 2. Deploy backend to Render

Create a Web Service from the GitHub repository:

- Root Directory: `backend`
- Build Command: `pnpm install --frozen-lockfile`
- Start Command: `pnpm start`
- Health Check Path: `/api/health`
- Environment: `NODE_ENV=production`

Set these Render environment variables:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Rotated MongoDB Atlas connection string |
| `JWT_SECRET` | Newly generated random secret |
| `CLIENT_URL` | `https://YOUR-VERCEL-DOMAIN.vercel.app` (comma-separate any additional web origins) |
| `APP_BASE_URL` | `https://YOUR-VERCEL-DOMAIN.vercel.app` |
| `MOBILE_SCHEME` | `greenhour` |
| `GOOGLE_CLIENT_ID` | Google Web OAuth client ID |
| `GOOGLE_IOS_CLIENT_ID` | iOS OAuth client ID, if iOS is enabled |
| `GOOGLE_ANDROID_CLIENT_ID` | Android OAuth client ID |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_SECURE` | `true` |
| `SMTP_USER` | Sender Gmail address |
| `SMTP_PASS` | Gmail App Password (not normal Gmail password) |
| `EMAIL_FROM` | `Green Hour <sender@gmail.com>` |

Do not include a trailing slash in the Vercel origin. `CLIENT_URL` must contain the exact scheme and host. Add `http://localhost:5173` as another comma-separated origin only if you need local web access to the production API.

After deploy, open `https://YOUR-RENDER-SERVICE.onrender.com/api/health`. `database` should report `Connected`. `email: SMTP configured` only confirms env values exist; send a real test email to verify SMTP credentials.

## 3. Deploy web frontend to Vercel

Import the same GitHub repository:

- Root Directory: `frontend`
- Framework Preset: Vite
- Build Command: `pnpm run build`
- Output Directory: `dist`

Set Vercel environment variables:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://YOUR-RENDER-SERVICE.onrender.com/api` |
| `VITE_SOCKET_URL` | `https://YOUR-RENDER-SERVICE.onrender.com` |
| `VITE_GOOGLE_CLIENT_ID` | Same Google Web OAuth client ID |
| `VITE_ANDROID_DOWNLOAD_URL` | Full GitHub Release asset URL for `GreenHour.apk` |
| `VITE_DEVELOPER_EMAIL` | Optional contact email |

`frontend/vercel.json` includes the SPA rewrite so refreshing `/login`, `/dashboard`, or magic-login URLs serves the React app. Vercel automatically deploys new commits pushed to the connected production branch.

After the first Vercel deployment, update Render's `CLIENT_URL` and `APP_BASE_URL` with the real Vercel domain, then redeploy/restart the backend. Update `VITE_API_URL` and `VITE_SOCKET_URL` with the real Render domain and redeploy the frontend if needed.

## 4. Android APK build with EAS

From `mobile/`:

```bash
pnpm install
Copy-Item .env.example .env
```

Set production values in `mobile/.env`:

- `EXPO_PUBLIC_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api`
- `EXPO_PUBLIC_SOCKET_URL=https://YOUR-RENDER-SERVICE.onrender.com`
- `EXPO_PUBLIC_WEBSITE_URL=https://YOUR-VERCEL-DOMAIN.vercel.app`
- Google OAuth client IDs matching the backend audience IDs
- `EXPO_PUBLIC_DEVELOPER_EMAIL` if needed

Then:

```bash
npx eas-cli login
npx eas-cli build --platform android --profile production
```

The `production` profile is configured to produce an APK for direct download. Keep the same Android package (`com.greenhour.app`) and the same EAS signing credentials for every update. Do not delete/reset the EAS Android keystore.

Upload the generated APK to a GitHub Release using the exact asset filename `GreenHour.apk`. Set Vercel's `VITE_ANDROID_DOWNLOAD_URL` to:

`https://github.com/OWNER/REPOSITORY/releases/latest/download/GreenHour.apk`

Replace `OWNER/REPOSITORY` with the actual public GitHub repository path. The website download link appears when this variable is configured. In the mobile app footer, **Visit website** opens `EXPO_PUBLIC_WEBSITE_URL`.

A new native APK must be built and released when the mobile app's JavaScript/native bundle or native dependencies change. The website and backend auto-deploy independently on GitHub pushes. OTA mobile updates are not enabled in this package yet; configure EAS Update separately after the first stable APK release if you want JavaScript-only mobile changes to update without a new APK.

## 5. Google OAuth checklist

- Web OAuth authorized JavaScript origin: exact Vercel origin.
- Backend `GOOGLE_CLIENT_ID` must be the web client ID used by the web app.
- Android OAuth client must use package `com.greenhour.app` and the SHA-1 fingerprint of the EAS signing certificate.
- Mobile Expo Google flow must use the corresponding web/iOS/Android client IDs.
- Keep all client IDs consistent between Google Cloud, Render, Vercel, and `mobile/.env`.

## 6. Final smoke test

1. Open backend `/api/health`; confirm database connection.
2. Register a fresh test account from the website; confirm welcome email.
3. Sign out and test login, forgot-password code, and one-time link.
4. Test Google login on web and a real Android device.
5. Start, pause, resume, stop, and delete a work session.
6. Confirm daily/monthly/yearly reports update on both clients.
7. Install the production APK; confirm it talks to the deployed API.
8. Tap **Visit website** in the mobile app.
9. Tap **Download Android app** on the website after setting the Vercel download URL.
10. Confirm that pushing a commit triggers Render and Vercel deployments.

## Notes

- `.env.example` files contain placeholders only. Create private local `.env` files and configure production secrets in Render/Vercel/EAS environment settings.
- `EXPO_PUBLIC_*` values are embedded in the mobile app at build time. Rebuild the APK after changing them.
- Never place MongoDB credentials, SMTP passwords, or JWT secrets in frontend/mobile environment variables.
