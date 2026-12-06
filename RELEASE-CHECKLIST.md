# Green Hour — release checklist

## Before a new Android build
- Keep `mobile/app.json` package/bundle IDs and `extra.eas.projectId` unchanged.
- Keep the existing EAS Android keystore; do not regenerate credentials.
- Confirm Google Cloud Android OAuth client uses package `com.greenhour.app`, the EAS keystore SHA-1, and that the Android custom URI scheme option is enabled.
- Confirm the redirect is `com.greenhour.app:/oauthredirect` and that the native Android manifest registers it.
- Confirm mobile `.env` contains the correct `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`, and Google client IDs. Do not commit `.env`.

## Development checks
1. Backend: `pnpm dev` from `backend`.
2. Web: `pnpm dev` from `frontend`; test register, login, Google login, password recovery, timer start/pause/resume/stop, notes, reports, and history.
3. Mobile: `npx expo start --dev-client --lan -c` from `mobile`; test the same flows on a small Android screen and a larger screen.
4. Verify the active timer survives app/browser closure and that web/mobile show the same account data.
5. Verify daily, monthly, yearly totals and saved work notes/history against completed sessions.

## Build and deployment
- Run web production build: `pnpm build` from `frontend`.
- Build Android only after the checks above pass: `npx eas-cli build --profile production --platform android` from `mobile`.
- Deploy backend with production `CLIENT_URL`, MongoDB, JWT/session, SMTP, and Google client IDs configured.
- Deploy web with production API/socket URLs and web Google client ID configured.

A successful local bundle or web build is not a substitute for testing OAuth return-to-app on a physical Android device. Google Cloud Console settings and EAS credentials are external to this source archive.

## UI polish update
- [ ] Verify Radix Slate-inspired dark palette on web and Android devices.
- [ ] Verify Today summary lists all completed sessions plus current active/paused session.
- [ ] Verify Month summary lists all sessions and shows period total.
- [ ] Verify Year summary shows each month and annual total.
- [ ] Verify Android splash background matches the app dark palette.
