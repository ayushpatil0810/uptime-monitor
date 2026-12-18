# 14 — Final Submission Checklist

Complete the submission items before sharing the public GitHub repository with reviewers.

The 2026-12-18 audit used a fresh clone of the local repository, and GitHub Actions CI is passing on `main`. The developer's independent review and open dependency-audit items remain listed below.

---

## 1. Repository Hygiene
- [x] Repository exists on GitHub with **public** visibility. [Service Uptime Monitor](https://github.com/ayushpatil0810/uptime-monitor)
- [x] Git history excludes `server/.env` and `client/.env`.
- [x] `node_modules/` and `client/dist/` are ignored via `.gitignore`.
- [x] `server/.env.example` and `client/.env.example` are committed and up to date.
- [x] Commit history uses Conventional Commits.

## 2. README Completeness (`README.md`)
- [x] Project name and concise problem statement.
- [x] Feature list matching actual implemented functionality.
- [x] Tech stack section listing backend, frontend, and testing tools.
- [x] Architecture overview of the client, server, database, and scheduler.
- [x] Prerequisites and step-by-step setup instructions for both packages.
- [x] Exact commands to run the server, client, and tests.
- [x] Real screenshots of sign-in, dashboard, monitor detail, and availability/check history.
- [x] "AI Development Experience" section summarizing real **CodeZero** (`frigga.code0`) Graph usage and **Codex** tasks from `docs/11-CODE0-USAGE-LOG.md`.
- [x] Known limitations section.
- [x] Zero leftover placeholders in the README.

## 3. Testing Evidence
- [x] `npm run typecheck` passes in both `server` and `client`.
- [x] Server tests pass (42 Jest tests across 4 suites, including Supertest and temporary MongoDB).
- [x] Client tests pass (8 Vitest tests across 4 suites).
- [x] GitHub Actions CI workflow (`.github/workflows/ci.yml`) passes on `main` (run `50351279337`: server typecheck/tests, client typecheck/tests, and Vite production build).
- [x] Manual QA checklist in `docs/08-TESTING-PLAN.md` has been executed end-to-end.

## 4. Security & Core Functionality Check
- [x] Passwords are hashed with `bcryptjs`, and API user responses exclude `passwordHash`.
- [x] Registration and login are rate-limited.
- [x] Monitor queries are scoped to the authenticated user.
- [x] Monitor URL validation accepts only HTTP and HTTPS, rejects localhost and private addresses, and allows saving unresolvable hostnames while still requiring public DNS before pinging.
- [x] The scheduler records checks for active monitors and skips paused monitors.
- [x] Dashboard displays status, last check, 24-hour uptime, and average response time.
- [x] Monitor detail paginates history and updates it after **Check now**.
- [ ] Resolve the production dependency audit findings before deployment.

The production audit reported critical findings affecting the MongoDB driver bundled with Mongoose and a high-severity finding affecting React Router. It lists two critical server package entries and one high plus one moderate client entry. npm proposed major upgrades to Mongoose 9 and React Router 7. The audited locks use Mongoose 8.24.15, MongoDB driver 6.22.0, and React Router DOM 6.30.6. [MongoDB driver advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c) · [React Router advisory](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6)

## 5. Independent Understanding Prep
- [ ] Reviewed every section and Q&A in `docs/13-UNDERSTANDING-GUIDE.md`.
- [ ] Can open any file in `server/src/` or `client/src/` and explain what it does without guessing.

## 6. Fresh-Clone Final Verification
- [ ] Cloned the public GitHub repo into a brand-new temporary directory.
- [x] Cloned the local Git repository into a brand-new temporary directory.
- [x] Followed the README to install both packages with `npm ci` and create local `.env` files.
- [x] Ran the documented type checks and test commands in both packages.
- [x] Built the client production bundle from the fresh clone.
- [x] Started both packages from the local clone, registered a user, added a monitor, and verified real scheduled and on-demand checks.

The local audit ran on Windows with Node.js 24.18.0, npm 11.16.0, and temporary MongoDB 7.0.24. The browser used alternate ports configured through the documented environment variables.
