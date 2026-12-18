# 08 — Testing Plan

## 1. Test Strategy
- **Backend Integration Tests (Jest + Supertest + `mongodb-memory-server`)**: Test the full Express middleware chain (validation, auth, rate limiting, controllers, services, Mongoose models, error formatting) against an in-memory MongoDB instance.
- **Backend Unit Tests (Jest + mocks)**: Test `pingService` and `schedulerService` deterministically by mocking `axios.get` and `dns.promises.lookup` (no flaky external network calls).
- **Frontend Component Tests (Vitest + React Testing Library)**: Test 3 critical user journeys (Login, Dashboard, Monitor Detail) with mocked API modules.
- **Manual QA**: Verify real-world scheduled pings, browser navigation, and error handling end-to-end.

---

## 2. Backend Test Cases

### Module A: Auth (`server/tests/auth.test.ts`)
1. `POST /api/auth/register` creates user, hashes password in DB, returns `201` with JWT and no `passwordHash`.
2. `POST /api/auth/register` rejects duplicate email with `409`.
3. `POST /api/auth/register` rejects short password (<8 chars) or invalid email with `400` and field-level `errors`.
4. `POST /api/auth/login` returns `200` and valid JWT for correct credentials.
5. `POST /api/auth/login` returns `401` for wrong password or unknown email.
6. `GET /api/auth/me` returns `200` with user profile when valid Bearer token is sent.
7. `GET /api/auth/me` returns `401` when token is missing, malformed, or expired.
8. Rate limiter returns `429` after exceeding `AUTH_RATE_LIMIT_MAX` requests to `/api/auth/login`.

### Module B: Monitors CRUD & History (`server/tests/monitor.test.ts`)
1. Unauthenticated requests to `/api/monitors` return `401`.
2. `POST /api/monitors` stores the first check and returns `201` with its status and metrics.
3. `POST /api/monitors` rejects invalid `intervalMinutes` (e.g., `7`), non-http URL (`ftp://example.com`), and SSRF targets (`http://localhost:5000`, `http://127.0.0.1`) with `400`.
4. `GET /api/monitors` returns only the authenticated user's monitors (User B cannot see User A's monitors) with accurate `uptimePercentage24h` and `avgResponseTimeMs24h`.
5. `GET /api/monitors/:id` returns `404` when requesting another user's monitor ID and `400` for a malformed ObjectId.
6. `PATCH /api/monitors/:id` updates `name`, `intervalMinutes`, and toggles `isActive` (`true` -> `false`).
7. `DELETE /api/monitors/:id` removes the monitor and cascades deletion of its `CheckResult` records.
8. `GET /api/monitors/:id/checks?page=1&limit=2` returns newest-first paginated items and accurate `pagination` metadata (`page`, `limit`, `total`, `totalPages`).
9. `POST /api/monitors/:id/check-now` creates a new `CheckResult` and updates `Monitor.lastStatus` and `Monitor.lastCheckedAt`.

### Module C: Ping Service (`server/tests/pingService.test.ts`)
1. HTTP `200` response saves `CheckResult` with `status: 'up'`, `statusCode: 200`, `errorMessage: null`, and updates monitor.
2. HTTP `503` response saves `status: 'down'`, `statusCode: 503`, and non-null `errorMessage`.
3. Axios timeout (`ECONNABORTED`) saves `status: 'down'`, `statusCode: null`, and timeout `errorMessage`.
4. Target URL resolving to private IP (`192.168.1.10`) is blocked by `ssrfGuard` and saved as `status: 'down'` with SSRF `errorMessage` without calling `axios.get`.

### Module D: Scheduler Service (`server/tests/schedulerService.test.ts`)
1. Selects active monitors with `lastCheckedAt: null`.
2. Selects active monitors where `now - lastCheckedAt >= intervalMinutes * 60000`.
3. Skips active monitors checked more recently than `intervalMinutes`.
4. Skips paused monitors (`isActive: false`) even if `lastCheckedAt` is `null`.
5. Continues checking remaining monitors if one monitor's check throws an unexpected error (`Promise.allSettled`).

---

## 3. Frontend Test Cases

### `client/src/tests/LoginPage.test.tsx`
1. Shows client-side validation errors when submitting empty email/password.
2. Calls `authApi.login` with entered credentials and navigates to `/` on success.
3. Displays server error message when login fails (`401`).

### `client/src/tests/DashboardPage.test.tsx`
1. Renders `EmptyState` when `monitorApi.getMonitors()` returns `[]`.
2. Renders monitor cards with status badge, 24h uptime percentage, and average response time when monitors exist.

### `client/src/tests/MonitorDetailPage.test.tsx`
1. Renders monitor details and check history rows.
2. Clicking "Check now" calls `monitorApi.checkMonitorNow(id)` and prepends the new check result to the table.

---

## 4. Edge Cases to Verify
- Monitor with 0 checks: `uptimePercentage24h` and `avgResponseTimeMs24h` render as `"—"` (not `NaN%` or `0%`).
- Monitor with checks older than 24 hours only: 24h metrics return `null` while older checks still appear in paginated history.
- Redirect responses (`301`/`302`): `maxRedirects: 0` treats 3xx as `'up'` without following potentially unsafe redirects.
- Requesting page beyond `totalPages` (e.g., `?page=99`) returns `items: []` with `200`, not an error.

---

## 5. How to Run Tests
```bash
# Run from the repository root
npm --prefix server test
npm --prefix client test
```

---

## 6. Manual QA Checklist
- [x] Register a new user and verify the dashboard redirect and navbar name.
- [x] Refresh the dashboard and verify session persistence via `GET /api/auth/me`.
- [x] Log out and verify that the dashboard redirects back to sign-in.
- [x] Create an active one-minute monitor for `https://example.com`.
- [x] Attempt to add `http://localhost:5000` and verify that the modal displays the validation error.
- [x] Verify the first check and metrics appear after saving, then wait for the monitor's scheduled interval and verify the next check.
- [x] Click **Check now** and verify the newest row appears at the top of the history.
- [x] Pause the monitor and verify that no new scheduled check is added during the next 65 seconds.
- [x] Edit the monitor's name and interval and verify that the changes survive reload.
- [x] Confirm deletion and verify that the monitor disappears from the dashboard.

Verified on 2026-12-18 in Chrome against the local API and temporary MongoDB. The scheduler and **Check now** made real HTTP requests to `https://example.com`. API and automated checks also covered null metrics, older-only history, redirect classification, and empty out-of-range pages.
