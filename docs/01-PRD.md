# 01 — Product Requirements Document (PRD)

## 1. Problem Statement
Small engineering teams and indie developers run websites, landing pages, and backend APIs without dedicated DevOps staff. When a service goes down or slows to a crawl, they often find out from users instead of their own tools. They need a lightweight, self-hosted uptime monitor that checks endpoints automatically and surfaces current health, 24-hour uptime, and recent failure details in one place.

---

## 2. Target Users
- **Primary User**: A developer or technical founder in a small team (1–10 people) who manages 3–25 web services or APIs and wants a clean dashboard to verify service availability.

---

## 3. User Stories
- **US-1**: As a user, I want to register an account and log in securely so my monitors are private to me.
- **US-2**: As a user, I want to add a monitor with a name, URL, check interval, and active/paused state so the system tracks my services.
- **US-3**: As a user, I want to edit, pause/resume, or delete a monitor so I can keep my list accurate as services change.
- **US-4**: As a user, I want the backend to automatically ping each active monitor on its schedule so I do not have to check URLs manually.
- **US-5**: As a user, I want a dashboard showing each monitor's current status, last checked time, 24-hour uptime percentage, and average response time so I can spot problems at a glance.
- **US-6**: As a user, I want a monitor detail page with paginated check history and a "Check now" button so I can inspect failures and verify fixes immediately.
- **US-7**: As a user, I want clear validation messages and consistent error handling so I immediately understand invalid inputs or server issues.

---

## 4. Functional Requirements

| ID | Requirement | Details |
| :--- | :--- | :--- |
| **FR-1** | User Registration | Users can register with `name`, `email`, and `password` (min 8 chars). Passwords are hashed with `bcryptjs` before storage. Returns JWT and sanitized user object. |
| **FR-2** | User Login & Session | Users can log in with `email` and `password` to receive a signed JWT. Authenticated users can fetch their profile via `GET /api/auth/me`. |
| **FR-3** | Create Monitor | Authenticated users can create a monitor with `name`, `url` (`http://` or `https://`), `intervalMinutes` (`1`, `5`, `10`, or `30`), and `isActive` (boolean, default `true`). |
| **FR-4** | Read Monitors (Dashboard Data) | Authenticated users can list only their own monitors, each enriched with `lastStatus`, `lastCheckedAt`, `uptimePercentage24h`, and `avgResponseTimeMs24h`. |
| **FR-5** | Update & Toggle Monitor | Authenticated users can edit `name`, `url`, `intervalMinutes`, or toggle `isActive` (active/paused) on their own monitors. |
| **FR-6** | Delete Monitor | Authenticated users can delete their own monitor, which also removes its stored `CheckResult` history. |
| **FR-7** | Scheduled Background Checks | A `node-cron` scheduler runs every minute, finds active monitors due for a check (`lastCheckedAt` is `null` or older than `intervalMinutes`), pings each URL with a configurable timeout (`PING_TIMEOUT_MS`), and saves a `CheckResult`. |
| **FR-8** | Check Result Recording | Each check stores `status` (`up` for 2xx–3xx responses, `down` for 4xx–5xx or network/timeout errors), `statusCode` (or `null`), `responseTimeMs`, `errorMessage` (or `null`), and `checkedAt`. |
| **FR-9** | Paginated Check History | Authenticated users can view a monitor's recent checks ordered newest-first with `page` and `limit` query parameters. |
| **FR-10** | On-Demand Check ("Check Now") | Authenticated users can click "Check now" on the monitor detail page (`POST /api/monitors/:id/check-now`) to run an immediate check, save the result, and refresh the UI. |
| **FR-11** | Validation & Error Handling | Both client forms and server endpoints validate inputs and return/display consistent error messages using the standard API error format. |

---

## 5. Non-Functional Requirements

| ID | Category | Requirement |
| :--- | :--- | :--- |
| **NFR-1** | Security — Passwords | Passwords must be hashed with `bcryptjs` (cost factor 10+) and `passwordHash` must never be returned in API responses. |
| **NFR-2** | Security — Ownership | Every monitor read, update, delete, check-history, and check-now query must be scoped to `req.user.id`. |
| **NFR-3** | Security — SSRF | Only `http://` and `https://` URLs are allowed; `localhost` and private/link-local IP ranges must be blocked before pinging. |
| **NFR-4** | Security — Rate Limiting | `/api/auth/register` and `/api/auth/login` must be rate-limited to mitigate brute-force attempts. |
| **NFR-5** | Security — HTTP Headers | Backend must use `helmet` and explicit `cors` origin configuration. |
| **NFR-6** | Performance — Timeouts | Outbound monitor pings must enforce `PING_TIMEOUT_MS` (default `5000` ms) so a hanging target cannot stall the scheduler. |
| **NFR-7** | Data Retention | `CheckResult` records must use a MongoDB TTL index (`CHECK_RETENTION_DAYS`, default 30 days) to prevent unbounded database growth. |
| **NFR-8** | Maintainability | Monorepo layout with thin controllers, service layer, automated backend tests (Jest/Supertest), and 2–3 key frontend tests (Vitest/RTL). |

---

## 6. Out of Scope (Future Work)
Do **not** implement any of the following in this version:
- Email, Slack, SMS, or webhook downtime alerts
- Multi-user teams, organizations, or role-based access control (RBAC)
- Multi-region check probes or distributed job queues (BullMQ/Redis)
- Custom HTTP methods, custom request headers, or response-body keyword assertions
- SSL certificate expiration monitoring
- Public status pages or real-time WebSocket push updates
- Password reset / email verification flows

---

## 7. Success Criteria
1. A new user can register, log in, create 2+ monitors, pause/resume a monitor, edit it, and delete it without errors.
2. Within 1–2 minutes of starting the server, active monitors with `intervalMinutes: 1` automatically record `CheckResult` entries in MongoDB.
3. The dashboard accurately displays `up`/`down`/`pending` status, last checked time, 24-hour uptime percentage, and 24-hour average response time.
4. The monitor detail page paginates check history and updates immediately when "Check now" is clicked.
5. Attempting to register a monitor pointing to `http://localhost:5000` or `http://127.0.0.1` is rejected with `400 Bad Request`.
6. All backend Jest tests and frontend Vitest tests pass on a fresh clone following `docs/09-SETUP.md`.
