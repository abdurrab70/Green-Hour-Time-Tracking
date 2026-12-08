# Green Hour

### Track your time. Understand your progress.

![Green Hour project logo](./greenhour-readme-logo.png)

**Green Hour** is a personal work-time tracking application built to
help users record focused work sessions, review their productivity, and
understand how their time is distributed across days, months, and years.

The project includes a React web application, an Expo / React Native
mobile application, and a shared Node.js + Express + MongoDB backend.

------------------------------------------------------------------------

## Project purpose

Green Hour is designed to solve a simple problem: keeping track of how
much time is actually spent working, without relying on manual time
calculations.

Users can start a work timer, pause it when needed, resume it later, and
stop/save the completed session with a note. The application then
organizes the recorded time into useful summaries and work history.

## Main features

-   **Account access:** Register and sign in using an email/username and
    password.
-   **Google sign-in:** Google authentication is supported for web and
    mobile clients.
-   **Password recovery:** Email-based recovery using a short-lived
    verification code and a one-time sign-in link.
-   **Work timer:** Start, pause, resume, and stop a work session.
-   **Session notes:** Add a note when saving a completed work session.
-   **Daily and long-term summaries:** Review daily, monthly, yearly,
    and all-time tracked time.
-   **Work history:** Browse completed sessions and inspect recorded
    work by date.
-   **Cross-device data:** Web and mobile clients use the same backend
    and MongoDB records.
-   **Live synchronization:** Socket.IO notifies signed-in clients when
    work-session data changes.
-   **Contact developer:** Signed-in users can open the contact form and
    send a message to the configured developer inbox.

## What the latest project updates address

The recent updates focus on the following usability issues and requested
behavior:

### 1. Smoother timer interaction

-   Reduce unnecessary dashboard updates while the timer display
    refreshes.
-   Keep the timer display visually stable when starting, pausing,
    resuming, or saving a session.
-   Avoid changing the timer digit color as a side effect of timer
    actions.
-   Keep the displayed elapsed time aligned with the saved session
    duration, including second-level precision.

### 2. Clearer work-history ordering

-   In **This month**, show the current running date at the top.
-   Keep the remaining dates in ascending serial order (1, 2, 3, ...).
-   In **This year**, show the running month first, followed by the
    other months in the intended chronological order.
-   When a month is opened, show its dates in ascending serial order.

### 3. Developer contact form

-   The GitHub icon opens the developer's GitHub profile.
-   The Gmail/contact icon opens an in-app contact popup.
-   The form displays the signed-in user's email and the configured
    developer email address.
-   Users can enter a subject and message, then submit the form.
-   Contact messages are sent through the backend's configured SMTP
    service; the signed-in user's verified email is used as the reply
    address.
-   Contact submissions are restricted to signed-in users and
    rate-limited by the backend.

> Note: SMTP delivery requires valid server-side email credentials. The
> contact form cannot deliver messages until the backend email
> environment variables are configured correctly.

## Technology stack

  -----------------------------------------------------------------------
  Area                                Technologies
  ----------------------------------- -----------------------------------
  Web frontend                        React, Vite, Tailwind CSS, Redux
                                      Toolkit, RTK Query, Axios

  Mobile app                          React Native, Expo

  Backend                             Node.js, Express

  Database                            MongoDB, Mongoose

  Authentication                      JWT-based sessions, Google OAuth /
                                      ID-token verification

  Real-time updates                   Socket.IO

  Email                               Nodemailer with SMTP

  Notifications                       react-hot-toast
  -----------------------------------------------------------------------

## Project structure

``` text
Green-Hour-Time-Tracking/
├── backend/       # Express API, MongoDB models, authentication, timer, reports
├── frontend/      # React + Vite web application
└── mobile/        # React Native + Expo application
```

## Local development

### Requirements

-   Node.js
-   pnpm
-   MongoDB database
-   Google OAuth credentials (if Google sign-in is enabled)
-   SMTP credentials (for welcome, recovery, and contact emails)

### Backend

``` bash
cd backend
pnpm install
```

Create `backend/.env` from `.env.example` and configure the required
values. At minimum, provide the MongoDB connection string and a strong
JWT secret.

``` bash
pnpm dev
```

The API health endpoint is available at:

``` text
http://localhost:5000/api/health
```

### Web frontend

``` bash
cd frontend
pnpm install
```

Create `frontend/.env.local` from `.env.example` and set the API,
Socket.IO, and Google client configuration.

``` bash
pnpm dev
```

### Mobile app

``` bash
cd mobile
pnpm install
```

Create `mobile/.env` from `.env.example`. Set the API and Socket.IO
URLs, Google client IDs, and the appropriate app scheme.

``` bash
pnpm start
```

For a physical phone, use the computer's LAN IP address instead of
`localhost` when pointing the app to a locally running backend.

## Environment configuration

### Backend

Common backend variables include:

``` env
MONGODB_URI=
JWT_SECRET=
CLIENT_URL=
APP_BASE_URL=

GOOGLE_CLIENT_ID=
GOOGLE_IOS_CLIENT_ID=
GOOGLE_ANDROID_CLIENT_ID=

SMTP_HOST=
SMTP_PORT=
SMTP_SECURE=
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=

CONTACT_RECEIVER_EMAIL=
```

### Web frontend

``` env
VITE_API_URL=
VITE_SOCKET_URL=
VITE_GOOGLE_CLIENT_ID=
VITE_DEVELOPER_EMAIL=
```

Set `CONTACT_RECEIVER_EMAIL` on the backend to the developer inbox. Set
`VITE_DEVELOPER_EMAIL` on the frontend to the same address so the
contact dialog displays the correct recipient.

For Gmail SMTP, use a Google **App Password** (with 2-Step Verification
enabled), not the normal Gmail account password. Keep all `.env` files
and SMTP secrets private; never commit them to Git.

## Timer data behavior

The backend is the source of truth for timer state. The frontend
interval is used to refresh the visible clock; it does not independently
own or persist the timer. A running session can continue if the browser
or app is closed. Pausing closes the current timed segment, resuming
starts another segment, and stopping completes the session and saves its
note.

## Deployment notes

The project can be deployed with separate frontend and backend hosting:

-   Deploy the backend with production environment variables, MongoDB
    access, Google OAuth configuration, and SMTP credentials.
-   Deploy the frontend with the production API and Socket.IO URLs.
-   Configure the exact frontend origin in the backend CORS settings.
-   Use HTTPS for production authentication cookies.
-   Keep secrets in the hosting provider's environment settings, not in
    source control.

## Developer

**Md. Abdur Rab**\
MERN Stack Developer

-   GitHub: [abdurrab70](https://github.com/abdurrab70)

------------------------------------------------------------------------

*Green Hour --- Make every hour count.*
