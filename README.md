# Service Uptime Monitor

A web app that automatically checks whether your websites and online services are up, measures how fast they respond, and keeps a history of outages in one simple dashboard.

---

## Use Cases
- **Catch outages early**: Spot when a website, store, or API stops working before customers notice.
- **Track reliability and speed**: Check 24-hour uptime and average load time at a glance.
- **Verify deployments**: Click **Check now** right after releasing an update to confirm the site responds.
- **Investigate past issues**: Review a timestamped log of failures, timeouts, and error messages.
- **Watch upcoming domains**: Add domains that are not live yet and track them until they come online.

---

## Core Features
- **Private Accounts**: Sign up and log in so each user only sees their own monitors.
- **Monitor Management**: Add, edit, pause/resume, and delete website or API monitors with `1`, `5`, `10`, or `30`-minute intervals.
- **Automatic Checks**: Pings active monitors on schedule in the background, including domains that are currently down or unreachable.
- **24-Hour Dashboard**: Shows current status (`Up`, `Down`, `Pending`), uptime percentage, average response time, and an availability strip.
- **On-Demand Checks & History**: Trigger an instant **Check now** test, view 24-hour charts, and browse paginated check logs with status codes and errors.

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
I used **CodeZero** (`frigga.code0` by Frigga Cloud Labs) in VS Code to explore the `uptime-monitor` codebase visually, alongside **Codex** for implementation and verification. Full notes are in [docs/11-CODE0-USAGE-LOG.md](docs/11-CODE0-USAGE-LOG.md).

1. **Architecture & dependency inspection (CodeZero Graph)**: Used the CodeZero **Graph** view (`Modules` mode) on `ayushpatil0810/uptime-monitor` to inspect how the backend (`services`, `utils`, `server/src/middleware`) and frontend (`pages`, `components`) depend on each other and confirm the layered structure.
2. **T05 · User model (Codex)**: Added schema validation, unique email index, default `passwordHash` exclusion, and safe JSON serialization. Strict type checking caught a missing timestamp field on the inferred document type, which was fixed by making schema types explicit and verified against MongoDB.
3. **T16–T17 · Scheduler and shutdown (Codex)**: Implemented due-monitor selection, overlap prevention, and graceful shutdown draining the active tick. Verified interval boundaries, skipped paused monitors, isolated rejected checks, and live cron persistence.
4. **T18–T20 · Authentication UI (Codex)**: Built session restoration, protected routes, and Board UI login/register forms. Browser testing verified registration, loading states, inline/server errors, logout, reload persistence, and automatic session clearing on `401`.
5. **T21–T23 · Monitor UI & T26–T27 · Tests (Codex)**: Built dashboard CRUD, **Check now**, and paginated check history, plus unit/component tests. Browser QA caught an accessibility warning on interval options (fixed with explicit text values), added route splitting for bundle size, narrowed the DNS mock overload, and scoped the observer stub for `jsdom`.

---

## Known Limitations & Future Work
- **Single-instance scheduler**: `node-cron` runs in-process and would duplicate checks if scaled horizontally without a distributed queue/lock.
- **No alerting**: Downtime is visible on the dashboard only (no email, Slack, or webhook notifications).
- **Single-region checks**: Pings originate from one server location.
- **In-memory auth rate limiter**: Counters reset on server restart.
- **SSRF edge cases**: Redirects are disabled (`maxRedirects: 0`), and DNS-rebinding protection is best-effort.
- **No live dashboard push**: Metrics refresh on load, manual refresh, or action; scheduled checks do not push live updates over WebSockets/SSE.

See [docs/12-KNOWN-LIMITATIONS.md](docs/12-KNOWN-LIMITATIONS.md) for full details.

---

## Contributors

- **Ayush Patil**
- **Code-Zero** (code0)
