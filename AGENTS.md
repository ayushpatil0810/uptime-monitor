# AGENTS.md — Coding Agent Instructions

## 1. Project Summary
**Service Uptime Monitor** is a full-stack MERN application that lets small teams register websites or APIs, automatically ping them on a schedule, view 24-hour uptime and response-time metrics on a dashboard, inspect paginated check history, and trigger on-demand checks.

This project is built for an academic/technical evaluation where the human developer must understand and explain every file. Keep the architecture simple, conventional, and readable. **Do not over-engineer.**

---

## 2. Fixed Tech Stack (Do Not Substitute)
- **Language**: TypeScript with strict type checking in both `/server` and `/client`. Use `.ts` for source and tests and `.tsx` for files containing JSX.
- **Backend (`/server`)**: Node.js, Express, Mongoose, `express-validator`, `jsonwebtoken`, `bcryptjs`, `node-cron`, `axios`, `helmet`, `cors`, `morgan`, `dotenv`
- **Frontend (`/client`)**: React (Vite), React Router (`react-router-dom`), Axios, Board UI (`https://www.boardui.com/`)
- **Testing**:
  - Backend: Jest, Supertest, `mongodb-memory-server`
  - Frontend: Vitest, React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`)

Do not add extra frameworks, ORMs, state libraries (e.g., Redux), or microservices.

---

## 3. Repository Structure
```text
/
├── AGENTS.md
├── README.md
├── .gitignore
├── .prettierrc
├── docs/
│   ├── 01-PRD.md
│   ├── 02-ARCHITECTURE.md
│   ├── 03-DATABASE-SCHEMA.md
│   ├── 04-API-SPEC.md
│   ├── 05-FRONTEND-SPEC.md
│   ├── 06-CODING-STANDARDS.md
│   ├── 07-TASKS.md
│   ├── 08-TESTING-PLAN.md
│   ├── 09-SETUP.md
│   ├── 10-CODE0-PROMPTS.md
│   ├── 11-CODE0-USAGE-LOG.md
│   ├── 12-KNOWN-LIMITATIONS.md
│   ├── 13-UNDERSTANDING-GUIDE.md
│   └── 14-SUBMISSION-CHECKLIST.md
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── jest.config.cjs
│   ├── src/
│   │   ├── config/          # db.ts, env.ts
│   │   ├── models/          # User.ts, Monitor.ts, CheckResult.ts
│   │   ├── controllers/     # authController.ts, monitorController.ts
│   │   ├── routes/          # index.ts, authRoutes.ts, monitorRoutes.ts
│   │   ├── middleware/      # authMiddleware.ts, errorMiddleware.ts, validateMiddleware.ts, rateLimitMiddleware.ts
│   │   ├── services/        # authService.ts, monitorService.ts, pingService.ts, schedulerService.ts
│   │   ├── utils/           # ApiError.ts, asyncHandler.ts, ssrfGuard.ts, logger.ts
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/               # setup.ts, auth.test.ts, monitor.test.ts, pingService.test.ts, schedulerService.test.ts
└── client/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── api/             # axiosClient.ts, authApi.ts, monitorApi.ts
        ├── components/      # Reusable UI components
        ├── pages/           # LoginPage.tsx, RegisterPage.tsx, DashboardPage.tsx, MonitorDetailPage.tsx, NotFoundPage.tsx
        ├── hooks/           # useAuth.ts, useMonitors.ts, useMonitorDetail.ts
        ├── context/         # AuthContext.tsx
        ├── tests/           # LoginPage.test.tsx, DashboardPage.test.tsx, MonitorDetailPage.test.tsx
        ├── App.tsx
        └── main.tsx
```

---

## 4. Naming Conventions
- **Backend TypeScript files**: `camelCase.ts` (`monitorService.ts`, `authMiddleware.ts`), except Mongoose models and error classes in `PascalCase.ts` (`User.ts`, `Monitor.ts`, `CheckResult.ts`, `ApiError.ts`).
- **Frontend React components & pages**: `PascalCase.tsx` (`DashboardPage.tsx`, `MonitorCard.tsx`).
- **Frontend hooks & API modules**: `camelCase.ts` (`useAuth.ts`, `monitorApi.ts`).
- **Variables & functions**: `camelCase` (`intervalMinutes`, `calculateUptime24h`).
- **Constants & env vars**: `UPPER_SNAKE_CASE` (`PING_TIMEOUT_MS`, `ALLOWED_INTERVALS`).
- **API routes**: plural lowercase nouns (`/api/monitors`, `/api/monitors/:id/checks`).

---

## 5. Mandatory Coding Rules
1. **Async/Await Everywhere**: Use `async/await` with `asyncHandler` in Express routes. Never leave unhandled promise rejections.
2. **Thin Controllers, Logic in Services**: Controllers only parse `req`, call a service, and format `res`. Business logic, DB queries, and aggregations belong in `server/src/services/`.
3. **No Secrets in Code**: Read all secrets and configuration from `process.env` via `server/src/config/env.ts`. Never hardcode `JWT_SECRET`, `MONGO_URI`, or passwords.
4. **Small, Single-Purpose Functions**: Keep functions short (~20–40 lines). Extract helpers when logic branches get deep.
5. **Meaningful Comments Only**: Do not narrate obvious syntax. Comment *why* a non-obvious decision exists (e.g., SSRF DNS lookup, TTL index calculation, or why `select: false` is set on `passwordHash`).
6. **Consistent API Responses**:
   - Success: `{ "success": true, "data": ... }`
   - Error: `{ "success": false, "message": "...", "errors": [...] }`
7. **Security Non-Negotiables**:
   - Never return `passwordHash` in any API response or log.
   - Always scope monitor queries to `{ _id: monitorId, user: userId }`.
   - Allow only `http://` and `https://` URLs and validate targets through `ssrfGuard.ts`.
   - Rate-limit `/api/auth/register` and `/api/auth/login`.
8. **Scope Discipline**: Implement only what is specified in `docs/01-PRD.md` through `docs/05-FRONTEND-SPEC.md`. Do not add unrequested features (e.g., email alerts, WebSockets, multi-user teams).

---

## 6. Workflow Rule — Ordered Task Batches
1. Read `docs/07-TASKS.md` and identify the next unchecked task in numerical order (`T01`, `T02`, ..., `T30`).
2. Before writing code, read the relevant specification docs referenced by that task (`02-ARCHITECTURE.md`, `03-DATABASE-SCHEMA.md`, `04-API-SPEC.md`, `05-FRONTEND-SPEC.md`, `06-CODING-STANDARDS.md`).
3. Work through tasks in numerical order. A batch may contain three to five consecutive tasks unless the human developer sets a different scope. Keep each implementation within its listed files.
4. Run the task's verification steps and `npm run typecheck` in each affected package once it has TypeScript sources.
5. Record the verified task in one atomic Conventional Commit following [the coding standards](docs/06-CODING-STANDARDS.md#5-git-commit-convention-conventional-commits). Stage only the task's changes, review the staged diff, and include its code, tests, and documentation together as applicable. Preserve unrelated staged and unstaged work.
6. After a batch, summarize the changes, verification results, and commit hashes. Continue within the authorized scope without asking for routine approval. Pause at a review point requested by the human developer or when a decision needs their input.

---

## 7. Definition of Done (For Every Task)
A task is complete only when all of the following are true:
- [ ] All files specified in the task exist at the exact paths defined in Section 3.
- [ ] Code matches `docs/03-DATABASE-SCHEMA.md`, `docs/04-API-SPEC.md`, `docs/05-FRONTEND-SPEC.md`, and `docs/06-CODING-STANDARDS.md`.
- [ ] No hardcoded secrets, unused imports, or leftover `console.log` debug statements.
- [ ] Existing and new tests pass (`npm test` in `/server` and `/client` as applicable).
- [ ] Type checking passes (`npm run typecheck` in each affected package with TypeScript sources).
- [ ] Manual verification steps from `docs/07-TASKS.md` have been checked or clearly handed to the human to run.
- [ ] One atomic Conventional Commit contains only the task's changes.
- [ ] The checkbox in `docs/07-TASKS.md` is marked `[x]` after verification.
