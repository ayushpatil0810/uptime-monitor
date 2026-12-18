# 05 — Frontend Specification

## 1. Tech Stack & UI Library
- **Framework**: React (Vite)
- **Routing**: React Router (`react-router-dom`)
- **HTTP Client**: Axios (`client/src/api/axiosClient.ts`)
- **UI Components**: Board UI (`https://www.boardui.com/`) for layout primitives, cards, buttons, badges, inputs, modals, and tables.

---

## 2. Routes & Protected Route Behaviour

| Path | Component | Access | Behaviour |
| :--- | :--- | :--- | :--- |
| `/login` | `LoginPage` | Public | If already authenticated, redirect to `/`. |
| `/register` | `RegisterPage` | Public | If already authenticated, redirect to `/`. |
| `/` | `DashboardPage` | Protected | Displays all monitors, summary stats, and Create/Edit/Pause/Delete actions. |
| `/monitors/:id` | `MonitorDetailPage` | Protected | Displays monitor metadata, 24h metrics, "Check now" button, and paginated check history. |
| `*` | `NotFoundPage` | Public | Displays a 404 message with a link back to `/`. |

Dashboard cards show the last 24 hours in hourly availability segments. The monitor detail page shows 30-minute segments and a line chart of average successful response times. Availability is red if any check in the period failed, green if all recorded checks succeeded, and gray when no checks were recorded. Tooltips show the period, its check counts, and the recorded HTTP status or error when available. Changes to the check-history page leave both charts on the full 24-hour window.

### `ProtectedRoute` Behaviour
1. While `AuthContext` is verifying an existing token on initial app load (`isInitializing === true`), render a centered loading spinner.
2. If `user` is `null`, redirect to `/login` using `<Navigate to="/login" replace />`.
3. If `user` is present, render `<Outlet />`.

---

## 3. Component Tree
```text
App
└── AuthProvider (AuthContext)
    └── BrowserRouter
        ├── Navbar (shown when authenticated)
        └── Routes
            ├── /login               -> LoginPage
            ├── /register            -> RegisterPage
            ├── ProtectedRoute
            │   ├── /                -> DashboardPage
            │   │   ├── EmptyState
            │   │   ├── MonitorCard (xN)
            │   │   │   └── StatusBadge
            │   │   ├── MonitorFormModal (Create / Edit)
            │   │   └── ConfirmDialog (Delete confirmation)
            │   └── /monitors/:id    -> MonitorDetailPage
            │       ├── StatusBadge
            │       ├── MonitorFormModal (Edit)
            │       ├── ConfirmDialog (Delete)
            │       └── CheckHistoryTable (with pagination controls)
            └── *                    -> NotFoundPage
```

---

## 4. State Management
No external state library is used:
- **Global Auth State (`client/src/context/AuthContext.tsx`)**:
  - Stores `user`, `token`, and `isInitializing`.
  - Persists `token` in `localStorage` under key `uptime_monitor_token`.
  - On mount, if a token exists, calls `GET /api/auth/me`. If valid, sets `user`; if `401`, clears `localStorage` and resets `user` to `null`.
  - Exposes `login(credentials)`, `register(payload)`, and `logout()`.
- **Page-Level Data Hooks**:
  - `useMonitors()` — Manages `monitors`, `loading`, `error`, `refetch()`, `createMonitor()`, `updateMonitor()`, `deleteMonitor()`.
  - `useMonitorDetail(id)` — Manages `monitor`, `checks`, `pagination`, `loading`, `checkingNow`, `error`, `setPage()`, and `triggerCheckNow()`.

---

## 5. API Layer Design (`client/src/api/`)
- **`axiosClient.ts`**:
  - `baseURL`: `import.meta.env.VITE_API_BASE_URL` (defaults to `http://localhost:5000/api`).
  - **Request Interceptor**: Reads `uptime_monitor_token` from `localStorage` and attaches `Authorization: Bearer <token>`.
  - **Response Interceptor**: Normalizes server errors into `{ message, errors, status }` so UI components can display field errors cleanly. If `401` is returned on a protected request, clears the stored token and triggers logout.
- **`authApi.ts`**: `register(data)`, `login(data)`, `getMe()`.
- **`monitorApi.ts`**: `getMonitors()`, `getMonitorById(id)`, `createMonitor(data)`, `updateMonitor(id, data)`, `deleteMonitor(id)`, `getMonitorChecks(id, { page, limit })`, `checkMonitorNow(id)`.

---

## 6. Client-Side Form Validation Rules
All forms validate before submitting and also render server-returned `errors` array messages beneath matching fields.

| Form | Field | Rules |
| :--- | :--- | :--- |
| **Register** | `name` | Required, 2–80 characters |
| | `email` | Required, valid email format |
| | `password` | Required, minimum 8 characters |
| **Login** | `email` | Required, valid email format |
| | `password` | Required, non-empty |
| **Monitor Form** | `name` | Required, 2–100 characters |
| | `url` | Required, must start with `http://` or `https://` and parse via `new URL(val)` |
| | `intervalMinutes` | Required, select from `[1, 5, 10, 30]` |
| | `isActive` | Boolean toggle (default `true`) |

---

## 7. Loading, Empty & Error States

| Page | Loading State | Empty State | Error State |
| :--- | :--- | :--- | :--- |
| **Login / Register** | Submit button disabled with "Signing in..." / "Creating account..." label | N/A | Inline error alert banner above form + field-level messages |
| **Dashboard** | Skeleton cards / loading spinner | `EmptyState`: "No monitors yet. Add your first website or API to start tracking uptime." + "+ Add Monitor" button | Error banner with "Retry" button |
| **Monitor Detail** | Loading spinner while fetching monitor; "Checking..." disabled state on "Check now" button | Check table shows: "No checks recorded yet. Click 'Check now' or wait for the next scheduled run." | Error banner (or "Monitor not found" with "Back to Dashboard" link on `404`) |

---

## 8. ASCII Wireframes

### Login / Register Page
```text
+----------------------------------------------------+
|               Service Uptime Monitor               |
|                                                    |
|         +--------------------------------+         |
|         | Sign In                        |         |
|         |                                |         |
|         | Email                          |         |
|         | [ asha@example.com           ] |         |
|         |                                |         |
|         | Password                       |         |
|         | [ ****************           ] |         |
|         |                                |         |
|         | [          Sign In           ] |         |
|         |                                |         |
|         | Don't have an account? Register|         |
|         +--------------------------------+         |
+----------------------------------------------------+
```

### Dashboard Page (`/`)
```text
+-------------------------------------------------------------------+
| Service Uptime Monitor                  Asha Patel   [ Logout ]   |
+-------------------------------------------------------------------+
| Monitors (2)                                     [ + Add Monitor ]|
|                                                                   |
| +-------------------------------+ +-----------------------------+ |
| | [ UP ] Marketing Site         | | [ DOWN ] Billing API        | |
| | https://example.com           | | https://api.example.com     | |
| |                               | |                             | |
| | 24h Uptime:  99.65%           | | 24h Uptime:  84.20%         | |
| | Avg Latency: 142 ms           | | Avg Latency: 610 ms         | |
| | Interval:    Every 5 min      | | Interval:    Every 1 min    | |
| | Last Check:  2 mins ago       | | Last Check:  30 secs ago    | |
| |                               | |                             | |
| | [View] [Pause] [Edit] [Delete]| | [View] [Pause] [Edit] [Del] | |
| +-------------------------------+ +-----------------------------+ |
+-------------------------------------------------------------------+
```

### Monitor Detail Page (`/monitors/:id`)
```text
+-------------------------------------------------------------------+
| Service Uptime Monitor                  Asha Patel   [ Logout ]   |
+-------------------------------------------------------------------+
| <- Back to Dashboard                                              |
|                                                                   |
| [ UP ] Marketing Site                [ Check Now ] [Edit] [Delete]|
| https://example.com   |   Every 5 min   |   Active                |
|                                                                   |
| +------------------+ +------------------+ +---------------------+ |
| | 24h Uptime       | | Avg Response     | | Last Checked        | |
| | 99.65%           | | 142 ms           | | 2026-01-15 10:25 UTC| |
| +------------------+ +------------------+ +---------------------+ |
|                                                                   |
| Recent Check History                                              |
| +-----------------------+--------+------+----------+------------+ |
| | Timestamp             | Status | Code | Response | Error      | |
| +-----------------------+--------+------+----------+------------+ |
| | 2026-01-15 10:25:00   | [ UP ] | 200  | 135 ms   | -          | |
| | 2026-01-15 10:20:00   | [DOWN] | -    | 5002 ms  | Timed out  | |
| +-----------------------+--------+------+----------+------------+ |
|                          [ Prev ]  Page 1 of 3  [ Next ]          |
+-------------------------------------------------------------------+
```
