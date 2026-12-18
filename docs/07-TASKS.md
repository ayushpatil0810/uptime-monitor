# 07 — Step-by-Step Build Plan (Tasks)

Work through these 30 tasks **in numerical order**, in batches of three to five unless the human developer sets a different scope. Follow the TypeScript and atomic commit rules in [AGENTS.md](../AGENTS.md). Verify and commit each task separately. Report each batch and pause when the human developer requests review or a decision needs their input.

---

## Phase 1: Setup

### - [x] T01: Initialize Monorepo, Root Config & Environment Templates
- **Files**: `.gitignore`, `.prettierrc`, `server/.env.example`, `server/package.json`, `server/package-lock.json`, `server/tsconfig.json`, `client/.env.example`, `client/package.json`, `client/package-lock.json`, `client/tsconfig.json`, `client/vite.config.ts`
- **Instructions**: Set up the backend TypeScript package with CommonJS output and configure React with Vite in `/client`. Install the fixed dependencies, TypeScript, and type declarations as needed. Enable strict checking in both `tsconfig.json` files and add a `typecheck` script using `tsc --noEmit` to each package. Add `tsx` as a backend dev dependency for running TypeScript locally. Copy `.env.example` files into `.env` locally and keep `.env` out of Git.
- **Acceptance Criteria**: `npm install` succeeds in both packages, both lockfiles exist, and both TypeScript configs enable strict checking.
- **Manual Verify**: Run `cd server && npm ls --depth=0` and `cd client && npm ls --depth=0`.

### - [x] T02: Server Environment Config & Logger
- **Files**: `server/src/config/env.ts`, `server/src/utils/logger.ts`
- **Instructions**: Load `dotenv` in `env.ts`, export typed config (`port`, `nodeEnv`, `mongoUri`, `jwtSecret`, `jwtExpiresIn`, `clientOrigin`, `pingTimeoutMs`, `checkRetentionDays`, `authRateLimitWindowMs`, `authRateLimitMax`), and throw a clear startup error if `MONGO_URI` or `JWT_SECRET` is missing outside `test`. Create a minimal `logger.ts` (`info`, `warn`, `error`) that suppresses noise during `NODE_ENV=test`.
- **Acceptance Criteria**: Missing `JWT_SECRET` fails fast with a readable message.
- **Manual Verify**: Run `npx tsx src/config/env.ts` inside `/server` and confirm it fails with a readable message if `JWT_SECRET` is missing outside `test`.

### - [x] T03: Error Utilities & Global Error Middleware
- **Files**: `server/src/utils/ApiError.ts`, `server/src/utils/asyncHandler.ts`, `server/src/middleware/errorMiddleware.ts`, `server/src/middleware/validateMiddleware.ts`
- **Instructions**: Implement `ApiError(statusCode, message, errors = [])`, `asyncHandler`, `validateMiddleware` (formats `express-validator` errors into `{ field, message }`), and `errorMiddleware` (handles `ApiError`, Mongoose `CastError`, `ValidationError`, duplicate key `11000`, and fallback `500` using `{ success: false, message, errors }`).
- **Acceptance Criteria**: All errors serialize to the exact format in `docs/04-API-SPEC.md`.
- **Manual Verify**: Reviewed alongside T04 health check and 404 route test.

### - [x] T04: Express App Skeleton, MongoDB Connection & Health Route
- **Files**: `server/src/config/db.ts`, `server/src/routes/index.ts`, `server/src/app.ts`, `server/src/server.ts`, `server/package.json`
- **Instructions**: Configure `helmet`, `cors({ origin: env.clientOrigin })`, `morgan`, and `express.json()` in `app.ts`. Mount `GET /api/health`, a 404 catch-all, and `errorMiddleware`. Connect MongoDB in `db.ts` and start listening in `server.ts` (keeping `app.ts` exportable without listening). Set the backend's `dev` script to `tsx watch src/server.ts`.
- **Acceptance Criteria**: `GET /api/health` returns `200` with `{ success: true, data: { status: "ok", timestamp } }`.
- **Manual Verify**: Start server with `npm run dev` and run `curl http://localhost:5000/api/health`.

---

## Phase 2: Auth

### - [x] T05: User Mongoose Model
- **Files**: `server/src/models/User.ts`
- **Instructions**: Implement `User` schema per `docs/03-DATABASE-SCHEMA.md` with `name`, `email` (unique, lowercase), `passwordHash` (`select: false`), and `timestamps: true`.
- **Acceptance Criteria**: `User.findOne()` excludes `passwordHash` unless `.select('+passwordHash')` is called.
- **Manual Verify**: Inspect schema fields against `docs/03-DATABASE-SCHEMA.md`.

### - [x] T06: Auth Middleware & In-Memory Rate Limiter
- **Files**: `server/src/middleware/authMiddleware.ts`, `server/src/middleware/rateLimitMiddleware.ts`
- **Instructions**: `authMiddleware` verifies `Authorization: Bearer <token>` using `jsonwebtoken`, attaches `req.user = { id, email }`, and throws `401 ApiError` on missing/invalid/expired tokens. `rateLimitMiddleware` implements a fixed-window in-memory limiter keyed by IP using `AUTH_RATE_LIMIT_WINDOW_MS` and `AUTH_RATE_LIMIT_MAX`, returning `429` when exceeded (expose a `reset()` helper for tests).
- **Acceptance Criteria**: Invalid token returns `401`; exceeding max requests returns `429` in the standard error envelope.
- **Manual Verify**: Reviewed in T08 via `curl`.

### - [x] T07: Auth Service
- **Files**: `server/src/services/authService.ts`
- **Instructions**: Implement `register({ name, email, password })`, `login({ email, password })`, and `getUserById(userId)`. Hash passwords with `bcryptjs` (10 rounds), verify with `bcrypt.compare`, sign JWT with `JWT_SECRET` and `JWT_EXPIRES_IN`, and return sanitized user DTO (`{ id, name, email, createdAt }`) without `passwordHash`. Throw `409` for duplicate email and `401` for invalid credentials.
- **Acceptance Criteria**: No `passwordHash` ever leaves `authService`.
- **Manual Verify**: Verified via T08 endpoints.

### - [x] T08: Auth Controller & Routes
- **Files**: `server/src/controllers/authController.ts`, `server/src/routes/authRoutes.ts`, `server/src/routes/index.ts`
- **Instructions**: Wire `POST /api/auth/register`, `POST /api/auth/login` (both with `rateLimitMiddleware` and `express-validator` rules), and `GET /api/auth/me` (with `authMiddleware`). Mount under `/api/auth` in `routes/index.ts`.
- **Acceptance Criteria**: All 3 endpoints match `docs/04-API-SPEC.md` status codes and payloads.
- **Manual Verify**: Use `curl` to register a user, log in, and call `GET /api/auth/me` with the returned Bearer token.

---

## Phase 3: Monitors CRUD

### - [x] T09: Monitor & CheckResult Mongoose Models
- **Files**: `server/src/models/Monitor.ts`, `server/src/models/CheckResult.ts`
- **Instructions**: Implement both schemas per `docs/03-DATABASE-SCHEMA.md`, including `{ user: 1, createdAt: -1 }`, `{ isActive: 1, lastCheckedAt: 1 }`, `{ monitor: 1, checkedAt: -1 }`, and the TTL index `{ checkedAt: 1 }` using `env.checkRetentionDays * 86400`.
- **Acceptance Criteria**: Indexes and field enums (`[1, 5, 10, 30]`, `['up', 'down', 'pending']`, `['up', 'down']`) match the schema doc exactly.
- **Manual Verify**: Start server and verify indexes exist in MongoDB (`db.checkresults.getIndexes()`).

### - [x] T10: SSRF Guard Utility
- **Files**: `server/src/utils/ssrfGuard.ts`
- **Instructions**: Implement `validateUrlForSsrf(rawUrl)` that parses URL, enforces `http:` or `https:`, rejects `localhost` / `.local`, resolves DNS via `dns.promises.lookup(hostname, { all: true })`, and blocks IPv4/IPv6 private, loopback, link-local, and unspecified ranges (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `0.0.0.0/8`, `::1`, `fc00::/7`, `fe80::/10`). Throw `ApiError(400, ...)` on violation.
- **Acceptance Criteria**: `http://localhost:5000`, `http://127.0.0.1`, `http://192.168.1.1`, `ftp://example.com` are rejected; `https://example.com` passes.
- **Manual Verify**: Quick Node one-liner testing blocked vs allowed URLs.

### - [x] T11: Monitor Service (CRUD & 24h Metrics Aggregation)
- **Files**: `server/src/services/monitorService.ts`
- **Instructions**: Implement `listMonitors(userId)`, `getMonitorById(userId, monitorId)`, `createMonitor(userId, data)`, `updateMonitor(userId, monitorId, data)`, `deleteMonitor(userId, monitorId)` (cascade deletes `CheckResult`), and `getMonitorChecks(userId, monitorId, { page, limit })`. Enforce user scoping on every query, validate URLs with `ssrfGuard`, and compute `uptimePercentage24h` and `avgResponseTimeMs24h` using a MongoDB aggregation over the last 24 hours.
- **Acceptance Criteria**: Accessing another user's monitor throws `404`; deleting a monitor deletes its checks; 24h metrics return `null` when no checks exist.
- **Manual Verify**: Verified via T13 endpoints.

### - [x] T12: Monitor Validators & Controller
- **Files**: `server/src/controllers/monitorController.ts`, `server/src/routes/monitorRoutes.ts`
- **Instructions**: Add `express-validator` chains for `:id` (valid MongoId), `createMonitor`, `updateMonitor`, and pagination query params (`page`, `limit`). Implement thin controller handlers calling `monitorService`.
- **Acceptance Criteria**: Invalid `intervalMinutes` (e.g., `7`), invalid URL, or bad ObjectId returns `400` with field-level `errors`.
- **Manual Verify**: Verified in T13.

### - [x] T13: Wire Monitor Routes
- **Files**: `server/src/routes/index.ts`
- **Instructions**: Mount `monitorRoutes` at `/api/monitors` protected by `authMiddleware`.
- **Acceptance Criteria**: Unauthenticated requests to `/api/monitors` return `401`; full CRUD works for authenticated users.
- **Manual Verify**: Test `POST`, `GET`, `PATCH`, `DELETE` on `/api/monitors` with `curl`.

---

## Phase 4: Scheduler and Ping Service

### - [x] T14: Ping Service
- **Files**: `server/src/services/pingService.ts`
- **Instructions**: Implement `checkMonitor(monitor)`: run `validateUrlForSsrf(monitor.url)`, send `axios.get(monitor.url, { timeout: env.pingTimeoutMs, maxRedirects: 0, validateStatus: () => true })`, measure elapsed `responseTimeMs`, classify `status` (`200 <= statusCode < 400` => `'up'`, else `'down'`), record `errorMessage` on failure/timeout/4xx/5xx, save `CheckResult`, and update `Monitor.lastStatus` and `Monitor.lastCheckedAt`. Return `{ checkResult, monitor }`.
- **Acceptance Criteria**: Timeouts and network errors do not crash the process; they save a `down` `CheckResult` with a clear `errorMessage`.
- **Manual Verify**: Verified in T15 via `POST /api/monitors/:id/check-now`.

### - [x] T15: Check-Now Endpoint
- **Files**: `server/src/controllers/monitorController.ts`, `server/src/routes/monitorRoutes.ts`, `server/src/services/monitorService.ts`
- **Instructions**: Implement `POST /api/monitors/:id/check-now`: verify monitor ownership, run `pingService.checkMonitor(monitor)`, recompute 24h stats for the updated monitor, and return `201` with `{ checkResult, monitor }`.
- **Acceptance Criteria**: Response matches `docs/04-API-SPEC.md` and updates dashboard metrics immediately.
- **Manual Verify**: Call `POST /api/monitors/<id>/check-now` via `curl` and confirm a new record appears in `GET /api/monitors/<id>/checks`.

### - [x] T16: Scheduler Service (`node-cron`)
- **Files**: `server/src/services/schedulerService.ts`
- **Instructions**: Implement `findDueMonitors(now = new Date())`, `runDueChecks()`, `startScheduler()`, and `stopScheduler()`. `startScheduler()` schedules `* * * * *` (every minute) using `node-cron`. Use an in-memory `isRunning` guard so overlapping ticks do not double-ping. Use `Promise.allSettled` so one failing monitor never aborts others.
- **Acceptance Criteria**: Paused monitors (`isActive: false`) are skipped; active monitors with `lastCheckedAt === null` or `now - lastCheckedAt >= intervalMinutes * 60000` are checked.
- **Manual Verify**: Verified in T17.

### - [x] T17: Integrate Scheduler into Server Startup & Graceful Shutdown
- **Files**: `server/src/server.ts`
- **Instructions**: Call `startScheduler()` after MongoDB connects (only when `NODE_ENV !== 'test'`). Handle `SIGINT`/`SIGTERM` to call `stopScheduler()`, close HTTP server, and disconnect Mongoose cleanly.
- **Acceptance Criteria**: Starting the server logs scheduler start; an active 1-minute monitor records a check within 60–70 seconds.
- **Manual Verify**: Run `npm run dev`, create a 1-minute monitor pointing to `https://example.com`, wait 65 seconds, and query `GET /api/monitors/:id/checks`.

---

## Phase 5: Frontend

### - [x] T18: Frontend API Client & Auth Context
- **Files**: `client/src/api/axiosClient.ts`, `client/src/api/authApi.ts`, `client/src/api/monitorApi.ts`, `client/src/context/AuthContext.tsx`, `client/src/hooks/useAuth.ts`
- **Instructions**: Configure Axios with `VITE_API_BASE_URL`, request token interceptor (`uptime_monitor_token`), and normalized error interceptor. Implement `AuthContext` with `user`, `token`, `isInitializing`, `login`, `register`, and `logout` per `docs/05-FRONTEND-SPEC.md`.
- **Acceptance Criteria**: Token persists across page reloads; `401` clears session cleanly.
- **Manual Verify**: Verified in T19.

### - [x] T19: App Routing, Navbar & ProtectedRoute
- **Files**: `client/index.html`, `client/src/App.tsx`, `client/src/main.tsx`, `client/src/components/Navbar.tsx`, `client/src/components/ProtectedRoute.tsx`, `client/src/pages/NotFoundPage.tsx`, and the Board UI theme, primitives, and build configuration needed by the shell.
- **Instructions**: Load `src/main.tsx` from `index.html`. Set up `BrowserRouter`, wrap app in `AuthProvider` and Board UI provider/styles, configure routes (`/login`, `/register`, `/`, `/monitors/:id`, `*`), and build `Navbar` (app title, user name, Logout button).
- **Acceptance Criteria**: Unauthenticated visit to `/` redirects to `/login`.
- **Manual Verify**: Start Vite (`npm run dev`) and open `http://localhost:5173/`.

### - [x] T20: Login & Register Pages
- **Files**: `client/src/pages/LoginPage.tsx`, `client/src/pages/RegisterPage.tsx`, `client/src/App.tsx`, and the Board UI input files used by the forms.
- **Instructions**: Build both pages with Board UI components, client-side validation rules from `docs/05-FRONTEND-SPEC.md`, loading states, and server error display. Redirect to `/` if already logged in.
- **Acceptance Criteria**: Invalid inputs show inline errors; successful login/register navigates to `/`.
- **Manual Verify**: Register a new account in the browser, log out, and log back in.

### - [x] T21: Reusable Monitor UI Components
- **Files**: `client/src/components/StatusBadge.tsx`, `client/src/components/EmptyState.tsx`, `client/src/components/ConfirmDialog.tsx`, `client/src/components/MonitorCard.tsx`, `client/src/components/MonitorFormModal.tsx`, and the Board UI primitives they use.
- **Instructions**: Build Board UI components for status badges (`up` green, `down` red, `pending` neutral), empty state, delete confirmation dialog, monitor summary card, and create/edit monitor modal (with URL, name, allowed interval dropdown `[1, 5, 10, 30]`, active toggle, and client + server validation errors).
- **Acceptance Criteria**: Components render cleanly with no console warnings.
- **Manual Verify**: Verified in T22.

### - [x] T22: Dashboard Page & `useMonitors` Hook
- **Files**: `client/src/hooks/useMonitors.ts`, `client/src/pages/DashboardPage.tsx`, `client/src/App.tsx`
- **Instructions**: Fetch monitors on mount, show loading/empty/error states, render `MonitorCard` grid with 24h uptime %, avg response time, status, and last checked time. Wire "+ Add Monitor", Edit, Pause/Resume (`PATCH`), Delete (`DELETE` with `ConfirmDialog`), and View link (`/monitors/:id`).
- **Acceptance Criteria**: Full monitor CRUD works end-to-end from the dashboard without page refresh.
- **Manual Verify**: Create, pause, resume, edit, and delete a monitor in the browser.

### - [x] T23: Monitor Detail Page, Check History Table & `useMonitorDetail` Hook
- **Files**: `client/src/hooks/useMonitorDetail.ts`, `client/src/components/CheckHistoryTable.tsx`, `client/src/pages/MonitorDetailPage.tsx`, `client/src/App.tsx`, and the Board UI table primitive.
- **Instructions**: Display monitor metadata, 24h summary cards, "Check now" button (with disabled loading state), and paginated `CheckHistoryTable` (Timestamp, Status, HTTP Code, Response Time, Error Message, Prev/Next buttons).
- **Acceptance Criteria**: Clicking "Check now" adds a new row to the top of the table and updates 24h metrics; pagination navigates between pages; invalid ID shows 404 state.
- **Manual Verify**: Open a monitor detail page, click "Check now" twice, and verify history updates.

---

## Phase 6: Testing

### - [x] T24: Backend Test Harness (`mongodb-memory-server`)
- **Files**: `server/jest.config.cjs`, `server/tests/setup.ts`, `server/package.json`, `server/package-lock.json`
- **Instructions**: Configure the `test` script and set up Jest for Node with a TypeScript transform. Create `setup.ts` to start `MongoMemoryServer` before tests, clear collections between tests, and stop the server after tests. Set required test env vars (`JWT_SECRET`, `PING_TIMEOUT_MS`).
- **Acceptance Criteria**: `npm test` runs cleanly with zero hanging open handles.
- **Manual Verify**: Run `cd server && npm test`.

### - [x] T25: Backend Integration Tests — Auth & Monitors CRUD
- **Files**: `server/tests/auth.test.ts`, `server/tests/monitor.test.ts`
- **Instructions**: Implement all Auth and Monitor test cases defined in `docs/08-TESTING-PLAN.md` (register, duplicate email, login, `/me`, rate limiting, CRUD, validation errors, SSRF blocking, user-scoping isolation, cascade delete, pagination).
- **Acceptance Criteria**: All auth and monitor tests pass.
- **Manual Verify**: Run `cd server && npm test`.

### - [x] T26: Backend Unit Tests — Ping Service & Scheduler Service
- **Files**: `server/tests/pingService.test.ts`, `server/tests/schedulerService.test.ts`
- **Instructions**: Mock `axios.get` and `dns.promises.lookup` to test 200 UP, 500 DOWN, timeout DOWN, SSRF-blocked URL, due vs not-due monitors, paused monitors skipped, and `Promise.allSettled` resilience.
- **Acceptance Criteria**: No real external network calls are made during tests; all ping and scheduler tests pass.
- **Manual Verify**: Run `cd server && npm test`.

### - [x] T27: Frontend Tests (Vitest + React Testing Library)
- **Files**: `client/package.json`, `client/package-lock.json`, `client/vite.config.ts`, `client/src/tests/setup.ts`, `client/src/tests/LoginPage.test.tsx`, `client/src/tests/DashboardPage.test.tsx`, `client/src/tests/MonitorDetailPage.test.tsx`
- **Instructions**: Configure Vitest with `jsdom` and `@testing-library/jest-dom`. Write 3 focused tests covering login validation & submission, dashboard rendering/empty state, and monitor detail "Check now" button interaction (mocking API modules).
- **Acceptance Criteria**: All 3 frontend test files pass.
- **Manual Verify**: Run `cd client && npm test`.

---

## Phase 7: Polish and Docs

### - [x] T28: End-to-End Manual QA & Edge-Case Fixes
- **Files**: `docs/08-TESTING-PLAN.md` and any bug-fix files discovered during QA
- **Instructions**: Execute every item in the Manual QA Checklist in `docs/08-TESTING-PLAN.md`. Fix any UI alignment, error-message, or edge-case issues found.
- **Acceptance Criteria**: Every manual QA item passes cleanly.
- **Manual Verify**: Complete the QA checklist in `docs/08-TESTING-PLAN.md`.

### - [ ] T29: Finalize `README.md`, `11-CODE0-USAGE-LOG.md` & `12-KNOWN-LIMITATIONS.md`
- **Files**: `README.md`, screenshots, and the supporting project documentation in `docs/`
- **Instructions**: Copy `README.template.md` to `README.md`, replace all `<!-- TODO -->` placeholders with real screenshots/demo links and real Code0 notes from `docs/11-CODE0-USAGE-LOG.md`, and add any project-specific limitations discovered during testing.
- **Acceptance Criteria**: Zero `<!-- TODO -->` markers remain in `README.md`.
- **Manual Verify**: Preview `README.md` in a Markdown viewer.
- **Status**: The README, screenshots, limitations, and verified Codex entries are complete. Code0-specific evidence is pending.

### - [x] T30: Fresh-Clone Verification & Submission Audit
- **Files**: `docs/14-SUBMISSION-CHECKLIST.md`, `docs/07-TASKS.md`, `docs/progress.md`
- **Instructions**: Clone the repo into a fresh temporary folder, follow `README.md` / `docs/09-SETUP.md` from scratch, run type checks and tests in both packages, and verify every checkbox in `docs/14-SUBMISSION-CHECKLIST.md`.
- **Acceptance Criteria**: Fresh clone installs, runs, and passes type checks and tests with zero undocumented steps.
- **Manual Verify**: Complete `docs/14-SUBMISSION-CHECKLIST.md`.
- **Status**: Local fresh-clone verification passed. The submission checklist records the outstanding GitHub, Code0, developer review, and dependency-audit items.
