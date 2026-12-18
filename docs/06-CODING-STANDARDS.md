# 06 — Coding Standards & Conventions

## 1. Naming Conventions

| Item | Convention | Examples |
| :--- | :--- | :--- |
| Backend files (general) | `camelCase.ts` | `authController.ts`, `monitorService.ts`, `ssrfGuard.ts` |
| Mongoose models & error classes | `PascalCase.ts` | `User.ts`, `Monitor.ts`, `CheckResult.ts`, `ApiError.ts` |
| React components & pages | `PascalCase.tsx` | `MonitorCard.tsx`, `DashboardPage.tsx` |
| React hooks & API clients | `camelCase.ts` | `useAuth.ts`, `useMonitors.ts`, `monitorApi.ts` |
| Functions & variables | `camelCase` | `isPrivateIp`, `getMonitorsWithStats` |
| Booleans | `is`/`has`/`can` prefix | `isActive`, `isInitializing`, `hasNextPage` |
| Constants & env vars | `UPPER_SNAKE_CASE` | `ALLOWED_INTERVALS`, `PING_TIMEOUT_MS` |
| Test files | `<module>.test.ts` or `<module>.test.tsx` | `auth.test.ts`, `LoginPage.test.tsx` |

Use TypeScript for application code and tests in both packages. Enable `strict` in each package's `tsconfig.json` and use `npm run typecheck` to check types without emitting files. Use `.tsx` only when a file contains JSX. Infer types where clear and declare types for API contracts and component props. Validate external input at runtime and narrow `unknown` before use.

---

## 2. File & Function Organization
- **Single Responsibility**: Each file has one clear purpose. Controllers handle HTTP translation only; services own business logic and database calls; utils hold pure helpers.
- **Function Size**: Aim for 20–40 lines per function. If a function needs more than 2 levels of nested `if` blocks, use early returns or extract a helper.
- **Import Order**:
  1. Built-in Node modules (`dns`, `net`, `url`)
  2. Third-party packages (`express`, `mongoose`, `axios`)
  3. Internal modules (`../services/monitorService`, `../utils/ApiError`)
- **No Circular Dependencies**: Dependency direction must flow downward: `routes -> controllers -> services -> models / utils`.

---

## 3. Commenting Rules
- **Comment *why*, not *what***.
- Good: `// Disable redirects so a public URL cannot redirect to 127.0.0.1 (SSRF)`
- Bad: `// Loop over monitors`
- Remove commented-out dead code before committing.

---

## 4. Error Handling Rules
- **Backend**:
  - Always throw `new ApiError(statusCode, message, errors)` for known operational errors.
  - Wrap every async Express handler with `asyncHandler`.
  - Never catch an error and swallow it silently. Either handle it cleanly (e.g., recording a failed ping as `status: 'down'`) or rethrow/forward to `next(err)`.
- **Frontend**:
  - Always handle loading, empty, and error states for every API call.
  - Display user-friendly messages from the backend's `{ message, errors }` response—never dump raw Axios stack traces into the UI.

---

## 5. Git Commit Convention (Conventional Commits)

Make one atomic commit per numbered task after verification. Include the task's implementation, tests, documentation, and lockfile changes together as applicable. Stage only the task's paths or hunks and review `git diff --cached` for unrelated changes before committing. Preserve other staged and unstaged work. Report the commit hash when handing the task back for review.

Use `<type>(<scope>): <short imperative summary>` (under 72 characters):
- `feat`: new feature (`feat(auth): add JWT register and login endpoints`)
- `fix`: bug fix (`fix(ping): record timeout error message when axios aborts`)
- `test`: adding or updating tests (`test(monitors): add user-scoping integration tests`)
- `refactor`: code restructuring without behavior change (`refactor(monitor): extract 24h stats helper`)
- `docs`: documentation updates (`docs(readme): add setup instructions and screenshots`)
- `chore`: tooling, config, dependencies (`chore(server): configure eslint and prettier`)

---

## 6. Branching Strategy
Keep Git simple for a solo or small-team project:
- `main`: always runnable and passing all tests.
- Create a short-lived branch per phase or feature group:
  - `feat/setup`
  - `feat/auth`
  - `feat/monitors-crud`
  - `feat/scheduler-ping`
  - `feat/frontend`
  - `test/suite`
  - `docs/polish`
- Run `npm test` before merging into `main`.

---

## 7. ESLint & Prettier Settings
Use consistent formatting across both `/server` and `/client`.

### `.prettierrc` (root)
```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "es5",
  "printWidth": 100,
  "tabWidth": 2
}
```

### ESLint Baseline Rules
- `no-unused-vars`: `error` (allow `_` prefix for unused Express `next` parameter)
- `no-console`: `warn` in `client/src`; use `server/src/utils/logger.ts` in `server/src`
- `eqeqeq`: `error` (always use `===` and `!==`)
- `prefer-const`: `error`
- `no-var`: `error`
