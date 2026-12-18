# 04 — REST API Specification

## 1. Conventions
- **Base URL**: `http://localhost:5000/api`
- **Content-Type**: `application/json`
- **Authentication**: Bearer JWT in the `Authorization` header:
  `Authorization: Bearer <token>`
- **Timestamps**: ISO 8601 UTC strings (e.g., `2026-01-15T10:30:00.000Z`).

### Standard Success Envelope
```json
{
  "success": true,
  "data": {}
}
```

### Standard Error Envelope
Every error response (4xx and 5xx) follows this exact structure:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "url",
      "message": "URL must use http or https protocol"
    }
  ]
}
```
For non-validation errors (e.g., 401, 404, 429, 500), `errors` is an empty array `[]`.

### Common HTTP Status Codes
- `200 OK` — Successful read, update, login, or delete
- `201 Created` — Resource created (`register`, `createMonitor`, `checkNow`)
- `400 Bad Request` — Validation failure, invalid ObjectId, or blocked SSRF URL
- `401 Unauthorized` — Missing, expired, or invalid JWT, or wrong credentials
- `404 Not Found` — Monitor does not exist or does not belong to the authenticated user
- `409 Conflict` — Duplicate email on registration
- `429 Too Many Requests` — Auth rate limit exceeded
- `500 Internal Server Error` — Unexpected server error

---

## 2. Health Endpoint

### `GET /api/health`
- **Auth Required**: No
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-01-15T10:30:00.000Z"
  }
}
```

---

## 3. Authentication Endpoints

### `POST /api/auth/register`
- **Auth Required**: No (Rate-limited)
- **Request Body**:
  - `name` (string, required, 2–80 chars)
  - `email` (string, required, valid email)
  - `password` (string, required, 8–72 chars)
- **Example Request**:
```json
{
  "name": "Asha Patel",
  "email": "asha@example.com",
  "password": "StrongPassword123"
}
```
- **Success Response (`201`)**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "65f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Asha Patel",
      "email": "asha@example.com",
      "createdAt": "2026-01-15T10:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
- **Error Responses**:
  - `400` — Invalid name, email, or password length
  - `409` — `{ "success": false, "message": "Email is already registered", "errors": [] }`
  - `429` — Rate limit exceeded

---

### `POST /api/auth/login`
- **Auth Required**: No (Rate-limited)
- **Request Body**:
  - `email` (string, required, valid email)
  - `password` (string, required, non-empty)
- **Example Request**:
```json
{
  "email": "asha@example.com",
  "password": "StrongPassword123"
}
```
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "65f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Asha Patel",
      "email": "asha@example.com",
      "createdAt": "2026-01-15T10:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
- **Error Responses**:
  - `400` — Missing or malformed email/password
  - `401` — `{ "success": false, "message": "Invalid email or password", "errors": [] }`
  - `429` — Rate limit exceeded

---

### `GET /api/auth/me`
- **Auth Required**: Yes
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "65f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Asha Patel",
      "email": "asha@example.com",
      "createdAt": "2026-01-15T10:00:00.000Z"
    }
  }
}
```
- **Error Responses**:
  - `401` — Missing or invalid JWT

---

## 4. Monitor Endpoints (All Auth Required & User-Scoped)

### `GET /api/monitors`
Returns all monitors owned by the authenticated user, enriched with 24-hour metrics.

Every monitor object also includes `activity`, with an ISO 8601 `startAt`, `bucketMinutes: 30`, and an array of populated `buckets` for the same 24-hour window. Each bucket contains its zero-based `index`, `checks`, `failures`, `avgSuccessfulResponseMs` (or `null` if none succeeded), and a `sample` with `checkedAt`, `statusCode`, and `errorMessage`. The sample is the latest failure in that period when one exists, otherwise the latest check. Missing bucket indices represent periods with no recorded checks.
- **Auth Required**: Yes
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "monitors": [
      {
        "id": "65f200000000000000000001",
        "name": "Marketing Site",
        "url": "https://example.com",
        "intervalMinutes": 5,
        "isActive": true,
        "lastStatus": "up",
        "lastCheckedAt": "2026-01-15T10:25:00.000Z",
        "uptimePercentage24h": 99.65,
        "avgResponseTimeMs24h": 142,
        "createdAt": "2026-01-14T08:00:00.000Z",
        "updatedAt": "2026-01-15T10:25:00.000Z"
      }
    ]
  }
}
```
- **Error Responses**: `401`

---

### `POST /api/monitors`
Creates a new monitor for the authenticated user, runs its first check, and returns the status and 24-hour metrics from that check.
- **Auth Required**: Yes
- **Request Body**:
  - `name` (string, required, 2–100 chars)
  - `url` (string, required, valid `http://` or `https://` URL, must pass SSRF guard)
  - `intervalMinutes` (number, required, one of `1`, `5`, `10`, `30`)
  - `isActive` (boolean, optional, default `true`)
- **Example Request**:
```json
{
  "name": "Public API",
  "url": "https://api.example.com/health",
  "intervalMinutes": 5,
  "isActive": true
}
```
- **Success Response (`201`)**:
```json
{
  "success": true,
  "data": {
    "monitor": {
      "id": "65f200000000000000000002",
      "name": "Public API",
      "url": "https://api.example.com/health",
      "intervalMinutes": 5,
      "isActive": true,
      "lastStatus": "up",
      "lastCheckedAt": "2026-01-15T10:30:01.000Z",
      "uptimePercentage24h": 100,
      "avgResponseTimeMs24h": 142,
      "createdAt": "2026-01-15T10:30:00.000Z",
      "updatedAt": "2026-01-15T10:30:01.000Z"
    }
  }
}
```
- **Error Responses**:
  - `400` — Validation error or URL resolves to localhost/private IP
  - `401` — Unauthorized

---

### `GET /api/monitors/:id`
Returns a single monitor owned by the user, including 24-hour stats.
- **Auth Required**: Yes
- **Path Param**: `id` (valid MongoDB ObjectId)
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "monitor": {
      "id": "65f200000000000000000001",
      "name": "Marketing Site",
      "url": "https://example.com",
      "intervalMinutes": 5,
      "isActive": true,
      "lastStatus": "up",
      "lastCheckedAt": "2026-01-15T10:25:00.000Z",
      "uptimePercentage24h": 99.65,
      "avgResponseTimeMs24h": 142,
      "createdAt": "2026-01-14T08:00:00.000Z",
      "updatedAt": "2026-01-15T10:25:00.000Z"
    }
  }
}
```
- **Error Responses**:
  - `400` — Invalid monitor ID format
  - `401` — Unauthorized
  - `404` — Monitor not found (or owned by another user)

---

### `PATCH /api/monitors/:id`
Partially updates a monitor (used for editing details and pausing/resuming).
- **Auth Required**: Yes
- **Path Param**: `id` (valid MongoDB ObjectId)
- **Request Body** (at least one field required):
  - `name` (string, optional, 2–100 chars)
  - `url` (string, optional, valid `http://` or `https://`, must pass SSRF guard)
  - `intervalMinutes` (number, optional, one of `1`, `5`, `10`, `30`)
  - `isActive` (boolean, optional)
- **Example Request**:
```json
{
  "intervalMinutes": 10,
  "isActive": false
}
```
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "monitor": {
      "id": "65f200000000000000000001",
      "name": "Marketing Site",
      "url": "https://example.com",
      "intervalMinutes": 10,
      "isActive": false,
      "lastStatus": "up",
      "lastCheckedAt": "2026-01-15T10:25:00.000Z",
      "uptimePercentage24h": 99.65,
      "avgResponseTimeMs24h": 142,
      "createdAt": "2026-01-14T08:00:00.000Z",
      "updatedAt": "2026-01-15T10:32:00.000Z"
    }
  }
}
```
- **Error Responses**: `400`, `401`, `404`

---

### `DELETE /api/monitors/:id`
Deletes the monitor and all associated `CheckResult` documents.
- **Auth Required**: Yes
- **Path Param**: `id` (valid MongoDB ObjectId)
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "deletedId": "65f200000000000000000001"
  }
}
```
- **Error Responses**: `400`, `401`, `404`

---

### `GET /api/monitors/:id/checks`
Returns paginated check history for a monitor, sorted by `checkedAt` descending.
- **Auth Required**: Yes
- **Path Param**: `id` (valid MongoDB ObjectId)
- **Query Params**:
  - `page` (integer, optional, default `1`, min `1`)
  - `limit` (integer, optional, default `20`, min `1`, max `100`)
- **Example Request**:
  `GET /api/monitors/65f200000000000000000001/checks?page=1&limit=20`
- **Success Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "65f300000000000000000099",
        "monitor": "65f200000000000000000001",
        "status": "up",
        "statusCode": 200,
        "responseTimeMs": 135,
        "errorMessage": null,
        "checkedAt": "2026-01-15T10:25:00.000Z"
      },
      {
        "id": "65f300000000000000000098",
        "monitor": "65f200000000000000000001",
        "status": "down",
        "statusCode": null,
        "responseTimeMs": 5002,
        "errorMessage": "Request timed out after 5000ms",
        "checkedAt": "2026-01-15T10:20:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 42,
      "totalPages": 3
    }
  }
}
```
- **Error Responses**: `400`, `401`, `404`

---

### `POST /api/monitors/:id/check-now`
Triggers an immediate ping for the monitor (even if paused), stores the `CheckResult`, and updates `lastStatus` and `lastCheckedAt`.
- **Auth Required**: Yes
- **Path Param**: `id` (valid MongoDB ObjectId)
- **Request Body**: None
- **Success Response (`201`)**:
```json
{
  "success": true,
  "data": {
    "checkResult": {
      "id": "65f300000000000000000100",
      "monitor": "65f200000000000000000001",
      "status": "up",
      "statusCode": 200,
      "responseTimeMs": 128,
      "errorMessage": null,
      "checkedAt": "2026-01-15T10:35:00.000Z"
    },
    "monitor": {
      "id": "65f200000000000000000001",
      "name": "Marketing Site",
      "url": "https://example.com",
      "intervalMinutes": 5,
      "isActive": true,
      "lastStatus": "up",
      "lastCheckedAt": "2026-01-15T10:35:00.000Z",
      "uptimePercentage24h": 99.66,
      "avgResponseTimeMs24h": 141,
      "createdAt": "2026-01-14T08:00:00.000Z",
      "updatedAt": "2026-01-15T10:35:00.000Z"
    }
  }
}
```
- **Error Responses**: `400`, `401`, `404`
