# Service Uptime Monitor

Service Uptime Monitor helps small teams track whether their websites and APIs are reachable. It records scheduled and on-demand checks and shows recent uptime and response times in one dashboard.

## Features

- Register and sign in with JWT authentication and rate-limited auth routes.
- Add, edit, pause, resume, and delete HTTP or HTTPS monitors. A new monitor runs its first check when saved. Active monitors then run at their chosen 1, 5, 10, or 30-minute interval.
- See current status, last checked time, 24-hour uptime, and average response time.
- Spot failed checks on dashboard availability strips and inspect 24-hour availability and response-time charts on each monitor.
- Trigger a check on demand and browse paginated history with HTTP status, latency, and error messages.

## Screenshots

| Sign in | Monitor dashboard | Monitor detail and check history |
| --- | --- | --- |
| ![Sign-in form](docs/screenshots/login.png) | ![Dashboard showing monitor status and uptime](docs/screenshots/dashboard.png) | ![Monitor detail with saved check results](docs/screenshots/monitor-detail.png) |

## Stack and architecture

- **Client** — React, TypeScript, Vite, React Router, Axios, Board UI, Tailwind CSS, and [beUI charts](https://beui.dev/charts).
- **Server** — Node.js, TypeScript, Express, Mongoose, MongoDB, `express-validator`, `jsonwebtoken`, `bcryptjs`, `node-cron`, Axios, Helmet, CORS, Morgan, and dotenv.
- **Tests** — Jest, ts-jest, Supertest, and `mongodb-memory-server` on the server. Vitest, jsdom, and React Testing Library on the client.

The React app calls an Express JSON API. Services handle database operations and monitor checks. The scheduler looks for due monitors every five seconds and respects each monitor’s interval. MongoDB stores check history with a TTL index, and the monitor service aggregates the latest 24 hours when the dashboard or detail page requests metrics. See the [architecture](docs/02-ARCHITECTURE.md) and [API specification](docs/04-API-SPEC.md).

## Local setup

Use Node.js 24 LTS with npm 11. Start a local MongoDB instance or have a MongoDB Atlas connection string ready. Verification used Node.js 24 and MongoDB 7.

Clone the [private GitHub repository](https://github.com/ayushpatil0810/uptime-monitor) using an account with access, then run these commands from its root.

```sh
npm --prefix server ci
npm --prefix client ci
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Use `Copy-Item server/.env.example server/.env` and `Copy-Item client/.env.example client/.env` in PowerShell.

In `server/.env`, set `MONGO_URI` and replace the `JWT_SECRET` placeholder. Generate a secret locally with this command.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the two packages in separate terminals from the repository root.

```sh
npm --prefix server run dev
```

```sh
npm --prefix client run dev
```

Open [http://localhost:5173](http://localhost:5173) to register and add a monitor. The backend health endpoint is [http://localhost:5000/api/health](http://localhost:5000/api/health). See the [setup guide](docs/09-SETUP.md) for environment settings and troubleshooting.

## Verification

```sh
npm --prefix server run typecheck
npm --prefix server test
npm --prefix client run typecheck
npm --prefix client test
```

Backend tests start their own MongoDB instance. The first install or test run may download a MongoDB binary. If a compatible binary is already cached, set `MONGOMS_DOWNLOAD_DIR` to that cache directory before installing or testing.

## AI development experience

Codex assisted this implementation. The [AI development log](docs/11-CODE0-USAGE-LOG.md) records completed tasks, verification, and corrections from this session. Code0-specific evidence remains pending.

## Known limitations

- The scheduler and auth rate limiter run in one API process. Multiple instances need shared coordination.
- Dashboard metrics refresh when data is fetched or updated by an action. Scheduled checks do not push live updates to the browser.
- Checks use HTTP GET from one server location. The app has no downtime notifications.

See [known limitations](docs/12-KNOWN-LIMITATIONS.md) for retention, authentication, and environment details.
