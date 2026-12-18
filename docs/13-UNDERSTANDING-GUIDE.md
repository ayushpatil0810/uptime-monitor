# 13 — Implementation Understanding Guide (Interview Prep)

Use this guide to review how every major part of **Service Uptime Monitor** works and practice answering evaluator questions concisely.

---

## 1. Authentication Flow (`authService.ts`, `authMiddleware.ts`, `rateLimitMiddleware.ts`)
- **How it works**: On registration, `bcryptjs` hashes the plaintext password with a salt (10 rounds) and stores only `passwordHash` (`select: false`). On login, we explicitly `.select('+passwordHash')`, compare using `bcrypt.compare`, and issue a JWT signed with `JWT_SECRET` containing `{ id, email }`. Protected routes run `authMiddleware`, which verifies the `Authorization: Bearer <token>` header and sets `req.user`. Auth endpoints are wrapped in `rateLimitMiddleware` to slow brute-force attacks.
- **Likely Questions & Model Answers**:
  1. *Why is `select: false` set on `passwordHash` in `User.ts`?*
     > It makes omitting the hash the safe default across every Mongoose query. Even if someone forgets to filter fields in a new query, `passwordHash` will never leak unless `.select('+passwordHash')` is explicitly requested (which we only do during login).
  2. *Why use `bcryptjs` instead of SHA-256 for passwords?*
     > SHA-256 is designed to be fast, which makes brute-forcing leaked hashes easy. `bcryptjs` is intentionally slow and includes a unique per-password salt to defeat rainbow tables and GPU cracking.
  3. *How do you prevent User A from viewing or deleting User B's monitors?*
     > Every query in `monitorService.ts` includes `user: userId` from the verified JWT (`req.user.id`), never from the request body. If a monitor doesn't match both `_id` and `user`, we return `404`.

---

## 2. Background Scheduler (`schedulerService.ts`)
- **How it works**: `node-cron` runs `runDueChecks()` every minute (`* * * * *`). It queries active monitors (`isActive: true`), filters those where `lastCheckedAt` is `null` or older than `intervalMinutes * 60000` ms, and runs `pingService.checkMonitor` on each using `Promise.allSettled`. An `isRunning` boolean prevents overlapping ticks if a batch takes longer than 60 seconds.
- **Likely Questions & Model Answers**:
  1. *Why run the cron every 1 minute instead of creating one cron job per monitor?*
     > A single 1-minute tick scales much better in memory and avoids dynamically creating/destroying cron timers whenever a user edits, pauses, or deletes a monitor.
  2. *Why use `Promise.allSettled` instead of `Promise.all`?*
     > `Promise.all` fails fast if any single promise rejects. `Promise.allSettled` guarantees that an unexpected error on one monitor never blocks checks for all other due monitors.
  3. *Why do we skip starting the scheduler when `NODE_ENV === 'test'`?*
     > Background timers keep the Node event loop open after Jest finishes, causing hanging tests and race conditions against the in-memory database.

---

## 3. Ping Service & SSRF Guard (`pingService.ts`, `ssrfGuard.ts`)
- **How it works**: Before making an HTTP request, `ssrfGuard.ts` checks that the URL scheme is `http:` or `https:`, resolves the hostname via `dns.promises.lookup`, and rejects loopback (`127.0.0.0/8`, `::1`) and private IP ranges (`10/8`, `172.16/12`, `192.168/16`, `169.254/16`). Then `pingService.ts` times `axios.get` with `timeout: PING_TIMEOUT_MS`, `maxRedirects: 0`, and `validateStatus: () => true` so 4xx/5xx responses are recorded cleanly as `down` rather than thrown as unhandled exceptions. It saves a `CheckResult` and updates `Monitor.lastStatus` and `Monitor.lastCheckedAt`.
- **Likely Questions & Model Answers**:
  1. *What is SSRF and how does this app mitigate it?*
     > Server-Side Request Forgery happens when an attacker tricks our server into requesting internal URLs (like `http://127.0.0.1:27017` or cloud metadata `http://169.254.169.254`). We block non-HTTP schemes, resolve DNS to reject private/loopback IPs on both save and ping, and disable HTTP redirects.
  2. *What happens if a monitored site hangs for 30 seconds?*
     > Axios aborts after `PING_TIMEOUT_MS` (5000 ms), `pingService` catches the timeout error, records a `CheckResult` with `status: 'down'`, `statusCode: null`, and an error message, and updates the monitor.
  3. *Why store `lastStatus` and `lastCheckedAt` on `Monitor` if `CheckResult` already has them?*
     > It avoids joining or sorting `CheckResult` on every scheduler tick and dashboard load, keeping queries fast with simple indexes.

---

## 4. Express Middleware Chain (`app.ts`, `validateMiddleware.ts`, `errorMiddleware.ts`)
- **How it works**: Requests flow through `helmet` -> `cors` -> `morgan` -> `express.json()` -> route-level middleware (`rateLimitMiddleware`, `authMiddleware`, `express-validator` + `validateMiddleware`) -> `asyncHandler(controller)` -> `errorMiddleware`. Any thrown `ApiError` or Mongoose error is converted into `{ success: false, message, errors }`.
- **Likely Questions & Model Answers**:
  1. *Why separate `app.ts` from `server.ts`?*
     > Supertest imports `app.ts` directly to test routes in memory without binding to a TCP port or starting MongoDB/cron inside `server.ts`.
  2. *Why use `asyncHandler` around controllers?*
     > In Express 4, rejected promises inside `async` route handlers are not automatically forwarded to `errorMiddleware`. `asyncHandler` catches rejections and passes them to `next(err)`.
  3. *How do you keep error responses consistent?*
     > Every validation error, custom `ApiError`, and Mongoose error (`CastError`, `11000` duplicate key) is normalized in one place—`errorMiddleware.ts`—into `{ success: false, message, errors }`.

---

## 5. React Auth Context & Protected Routes (`AuthContext.tsx`, `ProtectedRoute.tsx`)
- **How it works**: `AuthContext` holds `user`, `token`, and `isInitializing`. On app load, if `uptime_monitor_token` exists in `localStorage`, it calls `GET /api/auth/me` to verify the session before rendering protected routes. `ProtectedRoute` shows a spinner while initializing, redirects to `/login` if unauthenticated, and renders `<Outlet />` when authenticated.
- **Likely Questions & Model Answers**:
  1. *Why do we need `isInitializing` in `AuthContext`?*
     > Without it, refreshing a protected page like `/monitors/123` would briefly see `user === null` before `GET /api/auth/me` completes and immediately kick the user back to `/login`.
  2. *What happens if a user's JWT expires while they are using the app?*
     > The Axios response interceptor detects `401 Unauthorized`, clears `uptime_monitor_token` from `localStorage`, and triggers logout so the user is redirected to `/login`.
  3. *Why use React Context instead of Redux here?*
     > The only global state is the authenticated user session. Monitor lists and detail history are page-scoped and cleanly handled by custom hooks (`useMonitors`, `useMonitorDetail`).

---

## 6. Frontend API Layer (`axiosClient.ts`, `authApi.ts`, `monitorApi.ts`)
- **How it works**: `axiosClient.ts` creates a single configured Axios instance pointing to `VITE_API_BASE_URL`, attaches the Bearer token in a request interceptor, and normalizes error payloads in a response interceptor. Components never call `axios` directly; they call typed functions in `authApi.ts` and `monitorApi.ts`.
- **Likely Questions & Model Answers**:
  1. *Why separate `api/` modules from React components?*
     > It avoids repeating base URLs and auth headers across components, keeps UI files clean, and makes Vitest component tests easy because we only need to mock `authApi` or `monitorApi`.
  2. *Why does the frontend use `VITE_API_BASE_URL` instead of hardcoding `http://localhost:5000/api`?*
     > Vite injects `VITE_*` variables at build/dev time, letting the same codebase point to localhost in development and a deployed backend URL in production without code changes.
  3. *How are backend validation errors shown on forms?*
     > The response interceptor preserves `error.response.data.errors` (`[{ field, message }]`), which forms map directly to field-level error labels beneath each input.
