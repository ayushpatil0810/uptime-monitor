# 09 — Setup & Local Development Guide

## 1. Prerequisites
- **Node.js**: Node.js 24 LTS (`node -v`)
- **npm**: npm 11 (`npm -v`)
- **MongoDB**: A local MongoDB server or a MongoDB Atlas connection string. Verification used MongoDB 7.
- **Git**: Any recent version.

---

## 2. Installation Steps
```bash
# 1. Clone the repository
git clone <your-repo-url> uptime-monitor
cd uptime-monitor

# 2. Install backend dependencies
cd server
npm ci
cp .env.example .env

# 3. Install frontend dependencies
cd ../client
npm ci
cp .env.example .env
```

Edit `server/.env` and set a strong `JWT_SECRET` (at least 32 random characters) and your `MONGO_URI`.
In PowerShell, use `Copy-Item .env.example .env` in each package.

---

## 3. Environment Variables

### Server (`server/.env`)
| Variable | Required | Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | Port for the Express HTTP server |
| `NODE_ENV` | No | `development` | Runtime mode (`development`, `test`, `production`) |
| `MONGO_URI` | Yes | `mongodb://127.0.0.1:27017/uptime_monitor` | MongoDB connection string |
| `JWT_SECRET` | Yes | *(replace with 32+ char secret)* | Secret key used to sign/verify JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration window (e.g., `1d`, `7d`) |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Allowed CORS origin for the React frontend |
| `PING_TIMEOUT_MS` | No | `5000` | Outbound HTTP ping timeout in milliseconds |
| `CHECK_RETENTION_DAYS` | No | `30` | Days before MongoDB TTL index deletes old `CheckResult` rows |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No | `900000` | Auth rate-limit window in ms (`900000` = 15 minutes) |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Max auth requests per IP per window |

### Client (`client/.env`)
| Variable | Required | Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Yes | `http://localhost:5000/api` | Base URL for backend API requests |

---

## 4. Running the Application
Open two terminal windows:

### Terminal 1 — Backend Server
```bash
cd server
npm run dev
```
Expected output includes `Monitor scheduler started` and `Server listening on port 5000`.

### Terminal 2 — Frontend Client
```bash
cd client
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. Running Type Checks and Tests
```bash
# Backend test suite (uses in-memory MongoDB — local mongod not required)
cd server
npm run typecheck
npm test

# Frontend test suite (Vitest + React Testing Library)
cd ..
cd client
npm run typecheck
npm test
```

If a compatible MongoDB test binary is already cached, set `MONGOMS_DOWNLOAD_DIR` to its cache directory before running `npm ci` or `npm test` in `server`.

---

## 6. Common Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `MongooseServerSelectionError: connect ECONNREFUSED` | Local MongoDB service is not running | Start `mongod` (`brew services start mongodb-community` / `sudo systemctl start mongod`) or use a MongoDB Atlas URI in `server/.env`. |
| CORS error in browser console | `CLIENT_ORIGIN` mismatch | Ensure `CLIENT_ORIGIN=http://localhost:5173` (no trailing slash) in `server/.env` and restart the server. |
| `401 Unauthorized` immediately after login | `JWT_SECRET` changed or clock skew | Verify `JWT_SECRET` is set in `server/.env` and clear `localStorage` in DevTools. |
| `mongodb-memory-server` slow on first `npm test` | Downloading the MongoDB binary | Let the download finish, or point `MONGOMS_DOWNLOAD_DIR` at an existing compatible binary cache. |
| Monitor creation fails with `400` for local URL | SSRF guard working as designed | Use a public `http://` or `https://` URL (e.g., `https://example.com`); `localhost` and private IPs are intentionally blocked. |
