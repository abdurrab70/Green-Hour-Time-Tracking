# Green Hour Mobile (Expo)

This app uses the same Green Hour API and MongoDB data as the web app.

## Local setup

```powershell
pnpm install
Copy-Item .env.example .env
pnpm start
```

Set `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`, and `EXPO_PUBLIC_WEBSITE_URL` in `.env`.

- Android emulator API host: `10.0.2.2`
- Physical phone: use your development computer's LAN IPv4 address (not `localhost`).
- Production: use the deployed Render API URL and deployed Vercel website URL.

Google OAuth IDs must match the client IDs configured in Google Cloud and the backend.

## Production APK

```bash
npx eas-cli login
npx eas-cli build --platform android --profile production
```

The production profile creates an APK for direct distribution. Upload the result to a GitHub Release with asset name `GreenHour.apk`. Keep package ID `com.greenhour.app` and the same EAS signing credentials for future upgrades.

The **Visit website** footer link opens `EXPO_PUBLIC_WEBSITE_URL`.

See the repository's `DEPLOYMENT-GUIDE.md` for Render, Vercel, MongoDB, SMTP, Google OAuth, and release configuration.
