# 03 — Database Schema (Mongoose / MongoDB)

## 1. Entity Relationship Overview
```mermaid
erDiagram
    USER ||--o{ MONITOR : owns
    MONITOR ||--o{ CHECK_RESULT : records

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        date createdAt
        date updatedAt
    }
    MONITOR {
        ObjectId _id PK
        ObjectId user FK
        string name
        string url
        number intervalMinutes
        boolean isActive
        string lastStatus
        date lastCheckedAt
        date createdAt
        date updatedAt
    }
    CHECK_RESULT {
        ObjectId _id PK
        ObjectId monitor FK
        string status
        number statusCode
        number responseTimeMs
        string errorMessage
        date checkedAt
    }
```

- **User → Monitor**: One-to-Many (`Monitor.user` references `User._id`).
- **Monitor → CheckResult**: One-to-Many (`CheckResult.monitor` references `Monitor._id`). Deleting a `Monitor` cascades in application code (`monitorService.deleteMonitor`) to remove all matching `CheckResult` documents.

---

## 2. Collection: `users` (`server/src/models/User.ts`)

| Field | Type | Required | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto | Primary key |
| `name` | `String` | Yes | — | `trim: true`, `minlength: 2`, `maxlength: 80` |
| `email` | `String` | Yes | — | `unique: true`, `lowercase: true`, `trim: true`, valid email format |
| `passwordHash` | `String` | Yes | — | `select: false` (excluded from queries unless explicitly `.select('+passwordHash')`) |
| `createdAt` | `Date` | Auto | Auto | Managed by `{ timestamps: true }` |
| `updatedAt` | `Date` | Auto | Auto | Managed by `{ timestamps: true }` |

### Indexes
- `{ email: 1 }` — `unique: true` (enforces unique accounts and accelerates login lookups).

### Serialization Rule
Never return `passwordHash` or `__v`. Serialize users as:
```json
{
  "id": "65f1a2b3c4d5e6f7a8b9c0d1",
  "name": "Asha Patel",
  "email": "asha@example.com",
  "createdAt": "2026-01-15T10:00:00.000Z"
}
```

---

## 3. Collection: `monitors` (`server/src/models/Monitor.ts`)

| Field | Type | Required | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto | Primary key |
| `user` | `ObjectId` | Yes | — | `ref: 'User'`, indexed |
| `name` | `String` | Yes | — | `trim: true`, `minlength: 2`, `maxlength: 100` |
| `url` | `String` | Yes | — | `trim: true`, `maxlength: 2048`, must start with `http://` or `https://` |
| `intervalMinutes` | `Number` | Yes | `5` | `enum: [1, 5, 10, 30]` |
| `isActive` | `Boolean` | Yes | `true` | `true` = scheduled checks run; `false` = paused |
| `lastStatus` | `String` | Yes | `'pending'` | `enum: ['up', 'down', 'pending']` |
| `lastCheckedAt` | `Date` | No | `null` | Updated after every scheduled or manual check |
| `createdAt` | `Date` | Auto | Auto | Managed by `{ timestamps: true }` |
| `updatedAt` | `Date` | Auto | Auto | Managed by `{ timestamps: true }` |

### Indexes
- `{ user: 1, createdAt: -1 }` — Fast user-scoped dashboard listing sorted newest-first.
- `{ isActive: 1, lastCheckedAt: 1 }` — Allows the scheduler to quickly scan active monitors and determine which are due.

---

## 4. Collection: `checkresults` (`server/src/models/CheckResult.ts`)

| Field | Type | Required | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto | Primary key |
| `monitor` | `ObjectId` | Yes | — | `ref: 'Monitor'` |
| `status` | `String` | Yes | — | `enum: ['up', 'down']` |
| `statusCode` | `Number` | No | `null` | HTTP status code (e.g., `200`, `503`), or `null` on timeout/DNS/network error |
| `responseTimeMs` | `Number` | Yes | — | Non-negative integer (`min: 0`) |
| `errorMessage` | `String` | No | `null` | `maxlength: 500`; populated when `status === 'down'` (e.g., `"Request timed out after 5000ms"` or `"HTTP 503"`) |
| `checkedAt` | `Date` | Yes | `Date.now` | Timestamp when the check completed |

### Indexes
- **Compound Index**: `{ monitor: 1, checkedAt: -1 }` — Powers both paginated check history (`GET /api/monitors/:id/checks`) and 24-hour uptime/latency aggregations (`checkedAt >= now - 24h`).
- **TTL Index**: `{ checkedAt: 1 }` with `{ expireAfterSeconds: CHECK_RETENTION_DAYS * 86400 }` (default: `30 * 86400 = 2592000` seconds). MongoDB's background TTL monitor automatically purges expired check results.

> **Note on TTL Index Changes**: If `CHECK_RETENTION_DAYS` is changed after the index is first created in MongoDB, MongoDB will not silently update `expireAfterSeconds`; the existing TTL index must be dropped or updated via `collMod`.

---

## 5. 24-Hour Metrics Calculation Rules
Computed dynamically in `monitorService.ts` over `CheckResult` documents where `monitor === monitorId` and `checkedAt >= Date.now() - 24 * 60 * 60 * 1000`:
- `uptimePercentage24h`:
  - If `totalChecks === 0`, return `null`.
  - Otherwise, `Number(((upChecks / totalChecks) * 100).toFixed(2))`.
- `avgResponseTimeMs24h`:
  - If `totalChecks === 0`, return `null`.
  - Otherwise, `Math.round(sumResponseTimeMs / totalChecks)`.
