# 02 — System Architecture

## 1. System Overview
**Service Uptime Monitor** is a three-tier MERN monorepo application:
- **Client (`/client`)**: A React + Vite single-page application (SPA) styled with Board UI. It communicates with the backend exclusively through a centralized Axios client that attaches JWT Bearer tokens.
- **Server (`/server`)**: An Express REST API backed by Mongoose. It handles authentication, monitor CRUD, 24-hour metric aggregation, and runs an in-process `node-cron` scheduler that pings due monitors via Axios.
- **Database (MongoDB)**: Stores `users`, `monitors`, and `checkresults` collections with indexes optimized for user-scoped queries, 24-hour metric lookbacks, and automatic TTL expiration.

---

## 2. Component Diagram
```mermaid
flowchart LR
    User[Browser / User] --> Client[React + Vite SPA<br/>Board UI + Axios]
    Client -->|HTTP JSON + JWT| API[Express REST API<br/>helmet, cors, morgan]
    API --> AuthMW[Auth & Rate-Limit<br/>Middleware]
    AuthMW --> Controllers[Thin Controllers]
    Controllers --> Services[Services Layer<br/>auth, monitor, ping]
    Scheduler[node-cron Scheduler<br/>Polls every 5 seconds] --> Services
    Services --> SSRF[SSRF Guard<br/>DNS & IP Validation]
    SSRF -->|HTTP GET + Timeout| Targets[(External Websites<br/>& APIs)]
    Services --> Models[Mongoose Models]
    Models --> DB[(MongoDB)]
```

---

## 3. Request Flow (API Lifecycle)
Every HTTP request passes through a predictable Express middleware chain:
1. **Security & Logging**: `helmet()` sets secure headers, `cors({ origin: CLIENT_ORIGIN })` restricts browser origins, `morgan()` logs requests, `express.json()` parses JSON bodies.
2. **Route Matching**: `/api/auth/*` (rate-limited for login/register) or `/api/monitors/*` (protected by `authMiddleware`).
3. **Authentication (`authMiddleware`)**: Extracts `Authorization: Bearer <token>`, verifies JWT with `JWT_SECRET`, and attaches `req.user = { id, email }`.
4. **Validation (`express-validator` + `validateMiddleware`)**: Checks body, params, and query rules. On failure, throws an `ApiError(400, ...)` with field-level `errors`.
5. **Controller**: Extracts validated inputs, invokes the corresponding service function, and returns `{ success: true, data }`.
6. **Service**: Executes business logic, ownership checks, SSRF checks, and Mongoose queries.
7. **Central Error Handler (`errorMiddleware`)**: Catches all thrown/forwarded errors (including Mongoose `CastError`, duplicate key `11000`, and `ApiError`) and returns `{ success: false, message, errors }`.

---

## 4. Scheduler & Ping Flow

Monitor creation runs the first check after saving. The scheduler handles later checks when the monitor is active and its configured interval has elapsed.

```mermaid
sequenceDiagram
    participant Cron as node-cron (every 5 seconds)
    participant Sched as schedulerService
    participant DB as MongoDB
    participant Ping as pingService
    participant Guard as ssrfGuard
    participant Target as Target URL

    Cron->>Sched: Trigger runDueChecks()
    Sched->>DB: Find active monitors where lastCheckedAt is null or due
    DB-->>Sched: List of due monitors
    loop For each due monitor (Promise.allSettled)
        Sched->>Ping: checkMonitor(monitor)
        Ping->>Guard: validateUrlForSsrf(monitor.url)
        alt Blocked IP / Invalid URL
            Guard-->>Ping: Throw SSRF Error
            Ping->>DB: Save CheckResult (status: down, errorMessage)
        else Safe Public URL
            Guard-->>Ping: OK
            Ping->>Target: axios.get(url, { timeout: PING_TIMEOUT_MS })
            Target-->>Ping: HTTP status or timeout/network error
            Ping->>DB: Save CheckResult (status, statusCode, responseTimeMs, errorMessage)
            Ping->>DB: Update Monitor (lastStatus, lastCheckedAt)
        end
    end
```

---

## 5. Folder Structure & Purpose

### Server (`/server/src`)
| Folder | Purpose |
| :--- | :--- |
| `config/` | Environment loading/validation (`env.ts`) and MongoDB connection (`db.ts`). |
| `models/` | Mongoose schemas and indexes (`User.ts`, `Monitor.ts`, `CheckResult.ts`). |
| `controllers/` | Thin Express handlers that translate HTTP requests into service calls. |
| `routes/` | Route definitions combining middleware, validators, and controllers. |
| `middleware/` | Cross-cutting concerns: JWT auth, validation error formatting, rate limiting, and global error handling. |
| `services/` | Core business logic: auth, monitor CRUD + 24h stats, HTTP pinging, and cron scheduling. |
| `utils/` | Shared helpers: `ApiError`, `asyncHandler`, `ssrfGuard`, and `logger`. |

### Client (`/client/src`)
| Folder | Purpose |
| :--- | :--- |
| `api/` | Axios instance with interceptors (`axiosClient.ts`) and endpoint functions (`authApi.ts`, `monitorApi.ts`). |
| `components/` | Reusable presentational and form components built with Board UI. |
| `pages/` | Route-level views (`LoginPage`, `RegisterPage`, `DashboardPage`, `MonitorDetailPage`, `NotFoundPage`). |
| `hooks/` | Custom React hooks encapsulating data fetching and auth consumption. |
| `context/` | Global `AuthContext` managing the logged-in user and JWT lifecycle. |

---

## 6. Error Handling Strategy
- Operational errors (400 validation, 401 unauthorized, 404 not found, 409 conflict, 429 rate limit) are created with `new ApiError(statusCode, message, errors)`.
- All async controllers are wrapped in `asyncHandler(fn)` so rejected promises automatically pass to `next(err)`.
- `errorMiddleware` normalizes `ApiError`, Mongoose validation/cast errors, MongoDB duplicate key errors (`11000`), and unexpected 500 errors into a single JSON shape: `{ success: false, message, errors }`.
- Stack traces are logged server-side and never sent to the client in production.

---

## 7. Security Approach
- **Password Security**: `bcryptjs` (10 salt rounds) hashes passwords; `User.passwordHash` has `select: false` so queries never leak hashes by default.
- **User Scoping**: Every monitor query filters by `{ _id: id, user: req.user.id }`. Unauthorized access returns `404` rather than `403` to avoid leaking whether an ID exists.
- **SSRF Protection**: `ssrfGuard.ts` enforces `http:`/`https:` schemes, resolves hostnames via `dns.promises.lookup`, and rejects loopback, private RFC1918, link-local, and IPv6 local addresses both on monitor save and immediately before each ping. Redirects are disabled (`maxRedirects: 0`) on pings to prevent redirect-based SSRF bypasses.
- **Rate Limiting**: `rateLimitMiddleware.ts` applies an in-memory fixed-window limit (`AUTH_RATE_LIMIT_MAX` requests per `AUTH_RATE_LIMIT_WINDOW_MS`) on `/api/auth/register` and `/api/auth/login`.
- **HTTP Hardening**: `helmet` sets security headers; `cors` restricts requests to `CLIENT_ORIGIN`.

---

## 8. Key Design Decisions (Explained Briefly)
- **Separating `app.ts` from `server.ts`**: Exporting the Express `app` without calling `app.listen()` lets Supertest run integration tests without binding to a network port or starting the cron scheduler.
- **Thin Controllers + Service Layer**: Keeping Mongoose queries and HTTP ping logic in `services/` allows unit testing (`pingService`, `schedulerService`) without spinning up HTTP routes.
- **In-Process `node-cron` Scheduler**: Running the scheduler inside the Node process avoids adding Redis/BullMQ infrastructure, which keeps setup simple for a single-server deployment.
- **Denormalizing `lastStatus` and `lastCheckedAt` on `Monitor`**: Storing the latest check state on `Monitor` lets the scheduler find due monitors with one fast indexed query instead of joining `CheckResult`.
- **In-Memory Auth Rate Limiter**: Implementing a small fixed-window middleware avoids adding extra dependencies outside the fixed stack while remaining easy to read and explain.
- **TTL Index on `CheckResult`**: Letting MongoDB automatically delete checks older than `CHECK_RETENTION_DAYS` prevents disk exhaustion without needing a separate cleanup cron job.
