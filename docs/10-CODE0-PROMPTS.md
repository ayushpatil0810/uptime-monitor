# 10 — Ready-to-Paste Code0 Prompts

Paste one prompt at a time into Code0. Always review the diff and run the verification command before pasting the next prompt.

For implementation prompts, use strict TypeScript in both packages, run the applicable type checks and tests, and record each verified task in one atomic Conventional Commit. Include the commit hash in the handoff for review.

---

## Part 1: Build Prompts (By Phase)

### Phase 1: Setup (`T01`–`T04`)
```text
Read AGENTS.md, docs/02-ARCHITECTURE.md, docs/06-CODING-STANDARDS.md, and docs/07-TASKS.md.
Start with task T01 only. Follow the exact folder structure and fixed tech stack in AGENTS.md.
After finishing T01, stop, list every file created or modified, and give me the exact verification command to run before we proceed to T02.
```
*(After each task is reviewed and verified, reply: `T01 verified. Proceed to T02 only and stop after completion.` Repeat through `T04`.)*

### Phase 2: Auth (`T05`–`T08`)
```text
Read AGENTS.md, docs/03-DATABASE-SCHEMA.md, docs/04-API-SPEC.md, and docs/07-TASKS.md.
Implement task T05 only (User Mongoose model). Ensure passwordHash uses select: false and matches every constraint in docs/03-DATABASE-SCHEMA.md.
Stop after T05 so I can review before continuing to T06–T08 one by one.
```

### Phase 3: Monitors CRUD (`T09`–`T13`)
```text
Read AGENTS.md, docs/03-DATABASE-SCHEMA.md, docs/04-API-SPEC.md, and docs/07-TASKS.md.
Implement task T09 only (Monitor and CheckResult models, including the compound index { monitor: 1, checkedAt: -1 } and TTL index on checkedAt).
Stop after T09 for my review before proceeding to T10–T13 one task at a time.
```

### Phase 4: Scheduler & Ping Service (`T14`–`T17`)
```text
Read AGENTS.md, docs/02-ARCHITECTURE.md, docs/04-API-SPEC.md, and docs/07-TASKS.md.
Implement task T14 only (server/src/services/pingService.ts). Enforce PING_TIMEOUT_MS, maxRedirects: 0, SSRF validation via ssrfGuard.ts, and always save a CheckResult even when the request times out or fails.
Stop after T14 for review before moving to T15–T17 one at a time.
```

### Phase 5: Frontend (`T18`–`T23`)
```text
Read AGENTS.md, docs/04-API-SPEC.md, docs/05-FRONTEND-SPEC.md, and docs/07-TASKS.md.
Implement task T18 only (Axios API layer, AuthContext, and useAuth hook). Use Board UI conventions where applicable, persist the JWT under uptime_monitor_token, and normalize error responses.
Stop after T18 so I can review before proceeding through T19–T23 one task at a time.
```

### Phase 6: Testing (`T24`–`T27`)
```text
Read AGENTS.md, docs/08-TESTING-PLAN.md, and docs/07-TASKS.md.
Implement task T24 only (Jest config and mongodb-memory-server test harness in server/tests/setup.ts).
Run npm test in /server to confirm the harness exits cleanly with no open handles, then stop before T25–T27.
```

### Phase 7: Polish & Verification (`T28`–`T30`)
```text
Read docs/08-TESTING-PLAN.md and docs/14-SUBMISSION-CHECKLIST.md.
Review our current codebase against the API spec (docs/04-API-SPEC.md) and frontend spec (docs/05-FRONTEND-SPEC.md) and list any mismatches, missing error states, or leftover console.log statements without modifying files yet.
```

---

## Part 2: Utility Prompts (Debugging, Refactoring, Tests, Review, Learning)

### 1. Debugging Prompt
```text
I am hitting an error in Service Uptime Monitor.
Context:
- Endpoint / Page: <paste route or page>
- Expected behavior (per docs/04-API-SPEC.md or docs/05-FRONTEND-SPEC.md): <describe>
- Actual behavior / Error log: <paste exact error>

Read the relevant files first. Explain the root cause in plain English, show the minimal fix that follows docs/06-CODING-STANDARDS.md, and tell me how to verify the fix.
```

### 2. Refactoring Prompt
```text
Review <path/to/file> against AGENTS.md and docs/06-CODING-STANDARDS.md.
Identify any functions over ~40 lines, duplicated logic, or business logic leaking into controllers.
Propose a minimal refactor that keeps behavior identical and preserves all existing tests. Wait for my approval before editing.
```

### 3. Test Generation Prompt
```text
Read docs/08-TESTING-PLAN.md and <path/to/target-file>.
Write focused, deterministic tests in <path/to/test-file> covering the happy path, validation errors, auth/ownership boundaries, and edge cases listed in docs/08-TESTING-PLAN.md.
Mock external HTTP/DNS calls so tests never depend on the internet. Run npm test and report the results.
```

### 4. Code Review Prompt
```text
Act as a strict senior reviewer. Inspect the current git diff against:
1. AGENTS.md (security non-negotiables, thin controllers, no secrets)
2. docs/03-DATABASE-SCHEMA.md and docs/04-API-SPEC.md (exact field names and response shapes)
3. docs/06-CODING-STANDARDS.md (naming, error handling, readability)

List only real bugs, security risks, or spec mismatches with file paths and line numbers. Do not suggest over-engineering.
```

### 5. "Explain This File to Me" Prompt (For Independent Understanding)
```text
Read <path/to/file> and explain it to me as a junior developer preparing to defend this code in an evaluation:
1. What is this file's single responsibility in the architecture?
2. Walk through the execution flow step by step.
3. Highlight any tricky lines (async/await, Mongoose queries, middleware, or security checks) and why they were written that way.
4. Give me 2 questions an evaluator might ask about this file and how I should answer them.
```
