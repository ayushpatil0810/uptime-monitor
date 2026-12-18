# Service Uptime Monitor

A lightweight full-stack MERN application that helps small teams monitor websites and APIs, automatically track availability on a schedule, view 24-hour uptime and response-time metrics, and inspect paginated check history.

---

## Core Features
- **JWT Authentication**: User registration and login with `bcryptjs` password hashing and rate-limited auth routes.
- **Monitor Management (CRUD)**: Add, edit, pause/resume, and delete HTTP/HTTPS monitors with configurable check intervals (`1`, `5`, `10`, or `30` minutes).
- **Automated Background Checks**: In-process `node-cron` scheduler pings active monitors when due with request timeouts (`PING_TIMEOUT_MS`) and SSRF protection against localhost/private IP ranges.
- **Health Dashboard**: Displays current status (`up`, `down`, `pending`), last checked timestamp, 24-hour uptime percentage, and 24-hour average response time.
- **Monitor Detail & On-Demand Checks**: Paginated check history table (status, HTTP code, latency, error message) plus an instant **Check now** trigger.
- **Consistent Validation & Error Handling**: Validated forms on the client and `express-validator` + centralized error envelopes on the server.

---

## Tech Stack
- **Language**: TypeScript with strict type checking in both packages
- **Backend**: Node.js, Express, Mongoose, `express-validator`, `jsonwebtoken`, `bcryptjs`, `node-cron`, `axios`, `helmet`, `cors`, `morgan`, `dotenv`
- **Frontend**: React (Vite), React Router, Axios, [Board UI](https://www.boardui.com/)
- **Database**: MongoDB (with compound indexes and TTL retention on check history)
- **Testing**: Jest, Supertest, `mongodb-memory-server` (backend); Vitest, React Testing Library (frontend)

---

## Architecture Overview
```mermaid
flowchart LR
    Client[React + Vite + Board UI] -->|REST API + JWT| Server[Express API]
    Server --> Services[Auth / Monitor / Ping Services]
    Cron[node-cron Scheduler] --> Services
    Services --> DB[(MongoDB)]
    Services -->|HTTP GET + SSRF Guard| Targets[(Monitored URLs)]
```
See `docs/02-ARCHITECTURE.md` for full diagrams, folder layout, and design rationale.

---

## Screenshots & Demo
<!-- TODO: Add real screenshots (e.g., docs/screenshots/dashboard.png, docs/screenshots/detail.png) and/or a link to a short demo video. Remove this comment when done. -->

- **Dashboard**: `<!-- TODO: ![Dashboard Screenshot](...) -->`
- **Monitor Detail**: `<!-- TODO: ![Monitor Detail Screenshot](...) -->`
- **Live / Video Demo**: `<!-- TODO: Add link or remove if screenshots only -->`

---

## Prerequisites
- Node.js v18+ or v20+ LTS
- npm v9+
- MongoDB v6+ (local instance or MongoDB Atlas URI)

---

## Setup & Installation
```bash
# 1. Clone the repository
git clone <your-repo-url>
cd uptime-monitor

# 2. Configure and install backend
cd server
npm install
cp .env.example .env
# Edit server/.env and set MONGO_URI and JWT_SECRET

# 3. Configure and install frontend
cd ../client
npm install
cp .env.example .env
```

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

---

## Running Tests
```bash
# Backend tests (Jest + Supertest + mongodb-memory-server)
cd server
npm test

# Frontend tests (Vitest + React Testing Library)
cd client
npm test
```

---

## AI Development Experience (Code0)
<!-- TODO: Summarize your real experience using Code0 based on docs/11-CODE0-USAGE-LOG.md. Include 3–5 concrete tasks, what Code0 generated, what you verified, and any bugs or corrections you made manually. Remove this comment when done. -->

1. **Task 1**: `<!-- TODO -->`
2. **Task 2**: `<!-- TODO -->`
3. **Task 3**: `<!-- TODO -->`

---

## Known Limitations & Future Work
- **Single-instance scheduler**: `node-cron` runs in-process and would duplicate checks if scaled horizontally without a distributed queue/lock.
- **No alerting**: Downtime is visible on the dashboard only (no email, Slack, or webhook notifications).
- **Single-region checks**: Pings originate from one server location.
- **In-memory auth rate limiter**: Counters reset on server restart.
- **SSRF edge cases**: Redirects are disabled (`maxRedirects: 0`), and DNS-rebinding protection is best-effort.

See `docs/12-KNOWN-LIMITATIONS.md` for full details.
