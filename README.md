# Service Uptime Monitor

A lightweight full-stack MERN application that helps small teams monitor websites and APIs, automatically track availability on a schedule, view 24-hour uptime and response-time metrics, and inspect paginated check history.

---

## Core Features
- **JWT Authentication**: User registration and login with `bcryptjs` password hashing and rate-limited auth routes.
- **Monitor Management (CRUD)**: Add, edit, pause/resume, and delete HTTP/HTTPS monitors with configurable check intervals (`1`, `5`, `10`, or `30` minutes). A new monitor runs its first check when saved, and unresolvable domains can still be saved and tracked as `down`.
- **Automated Background Checks**: In-process `node-cron` scheduler polls every 5 seconds and pings active monitors when their interval elapses, with request timeouts (`PING_TIMEOUT_MS`) and SSRF protection against localhost/private IP ranges.
- **Health Dashboard**: Displays current status (`up`, `down`, `pending`), last checked timestamp, 24-hour uptime percentage, 24-hour average response time, and compact 24-hour availability strips.
- **Monitor Detail & On-Demand Checks**: 24-hour availability and response-time charts ([beUI charts](https://beui.dev/charts)), paginated check history table (status, HTTP code, latency, error message), and an instant **Check now** trigger.
- **Consistent Validation & Error Handling**: Validated forms on the client and `express-validator` + centralized error envelopes on the server, plus a Board UI 404 Not Found page.

---

## Tech Stack
- **Language**: TypeScript with strict type checking in both packages
- **Backend**: Node.js, Express, Mongoose, `express-validator`, `jsonwebtoken`, `bcryptjs`, `node-cron`, `axios`, `helmet`, `cors`, `morgan`, `dotenv`
- **Frontend**: React (Vite), React Router, Axios, [Board UI](https://www.boardui.com/), Tailwind CSS, [beUI charts](https://beui.dev/charts)
- **Database**: MongoDB (with compound indexes and TTL retention on check history)
- **Testing**: Jest, Supertest, `mongodb-memory-server` (backend); Vitest, React Testing Library (frontend)

---

## Architecture Overview
```mermaid
flowchart LR
    User[Browser / User] --> Client[React + Vite SPA<br/>Board UI + beUI Charts + Axios]
    Client -->|REST API + JWT| Server[Express API<br/>helmet, cors, morgan]
    Server --> MW[Auth & Rate-Limit<br/>Middleware]
    MW --> Controllers[Thin Controllers]
    Controllers --> Services[Auth / Monitor / Ping Services]
    Cron[node-cron Scheduler<br/>Polls every 5 seconds] --> Services
    Services --> Guard[SSRF Guard<br/>DNS & IP Validation]
    Guard -->|HTTP GET + Timeout| Targets[(Monitored URLs)]
    Services --> Models[Mongoose Models]
    Models --> DB[(MongoDB)]
```
See [docs/02-ARCHITECTURE.md](docs/02-ARCHITECTURE.md) for full diagrams, folder layout, and design rationale.

---

## Screenshots & Demo

- **Sign In**:
  ![Sign-in form](docs/screenshots/login.png)
- **Dashboard**:
  ![Dashboard showing monitor status, 24-hour uptime, and availability strips](docs/screenshots/dashboard.png)
- **Monitor Detail**:
  ![Monitor detail with 24-hour response-time chart](docs/screenshots/monitor-detail.png)
- **Availability & Check History**:
  ![Monitor availability strip and paginated check history table](docs/screenshots/check-history.png)

---

## Prerequisites
- Node.js v20+ LTS (verification used Node.js 24 LTS)
- npm v9+ (verification used npm 11)
- MongoDB v6+ (local instance or MongoDB Atlas URI)

---

## Setup & Installation
```bash
# 1. Clone the repository
git clone https://github.com/ayushpatil0810/uptime-monitor.git
cd uptime-monitor

# 2. Configure and install backend
cd server
npm ci
cp .env.example .env
# Edit server/.env and set MONGO_URI and JWT_SECRET

# 3. Configure and install frontend
cd ../client
npm ci
cp .env.example .env
```

In PowerShell, copy the templates with `Copy-Item server/.env.example server/.env` and `Copy-Item client/.env.example client/.env`.

Generate a local `JWT_SECRET` with:
```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

See [docs/09-SETUP.md](docs/09-SETUP.md) for environment settings and troubleshooting.

---

## Running the Application
```bash
# Terminal 1 — Start backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Start frontend (http://localhost:5173)
cd client
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) to register and add a monitor. The backend health endpoint is [http://localhost:5000/api/health](http://localhost:5000/api/health).

---

## Running Tests
```bash
# Backend typecheck and tests (Jest + Supertest + mongodb-memory-server)
cd server
npm run typecheck
npm test

# Frontend typecheck and tests (Vitest + React Testing Library)
cd client
npm run typecheck
npm test
```

Backend tests start their own temporary MongoDB instance via `mongodb-memory-server`. The first run downloads a MongoDB binary; set `MONGOMS_DOWNLOAD_DIR` to reuse an existing cache directory.

---

## AI Development Experience (Code0)
The verified AI development history in [docs/11-CODE0-USAGE-LOG.md](docs/11-CODE0-USAGE-LOG.md) covers work completed with Codex in this workspace (Code0-specific evidence remains pending):

1. **T05 · User model**: Added schema validation, unique email index, default `passwordHash` exclusion, and safe JSON serialization. Strict type checking caught a missing timestamp field on the inferred document type, which was fixed by making schema types explicit and verified against MongoDB.
2. **T16–T17 · Scheduler and shutdown**: Implemented due-monitor selection, overlap prevention, and graceful shutdown draining the active tick. Verified interval boundaries, skipped paused monitors, isolated rejected checks, and live cron persistence.
3. **T18–T20 · Authentication UI**: Built session restoration, protected routes, and Board UI login/register forms. Browser testing verified registration, loading states, inline/server errors, logout, reload persistence, and automatic session clearing on `401`.
4. **T21–T23 · Monitor UI**: Built dashboard CRUD, **Check now**, and paginated check history. Browser QA caught an accessibility warning on interval options (fixed with explicit text values), verified retry behavior on paginated history, and added route splitting to remove the production bundle-size warning.
5. **T26–T27 · Automated tests**: Added scheduler/ping unit tests and component tests for login, dashboard, and monitor detail. Narrowed the DNS mock to the all-address lookup overload and scoped the observer stub for `jsdom` compatibility.

---

## Known Limitations & Future Work
- **Single-instance scheduler**: `node-cron` runs in-process and would duplicate checks if scaled horizontally without a distributed queue/lock.
- **No alerting**: Downtime is visible on the dashboard only (no email, Slack, or webhook notifications).
- **Single-region checks**: Pings originate from one server location.
- **In-memory auth rate limiter**: Counters reset on server restart.
- **SSRF edge cases**: Redirects are disabled (`maxRedirects: 0`), and DNS-rebinding protection is best-effort.
- **No live dashboard push**: Metrics refresh on load, manual refresh, or action; scheduled checks do not push live updates over WebSockets/SSE.

See [docs/12-KNOWN-LIMITATIONS.md](docs/12-KNOWN-LIMITATIONS.md) for full details.
