# 11 — AI Development Log

This log covers work performed with Codex in the project workspace. The verification below was run during that collaboration. Code0-specific submissions and developer verification can be added when there is evidence to record.

| Task | Implementation | Verification and corrections |
| --- | --- | --- |
| T05 · User model | Added schema validation, the unique email index, default password-hash exclusion, and safe JSON serialization. | A strict type check caught the missing timestamp field on the inferred document type. The schema types were made explicit, then live MongoDB checks confirmed uniqueness and password projection. |
| T16–T17 · Scheduler and shutdown | Added due-monitor selection, overlap prevention, and shutdown that drains the active tick. | Tested the interval boundary, skipped paused monitors, and isolated rejected checks. A live cron tick persisted a check and the shutdown path exited cleanly. |
| T18–T20 · Authentication UI | Added session restoration, protected routes, and Board UI login and registration forms. | Chrome verified registration, loading feedback, inline and server errors, logout, reload persistence, and automatic session clearing on a protected 401. |
| T21–T23 · Monitor UI | Added dashboard CRUD, check-now, and paginated history. | Chrome exposed an accessibility warning for interval options. Explicit text values removed it. Retrying a failed history request was verified on the requested page, and route splitting removed the production bundle-size warning. |
| T26–T27 · Automated tests | Added scheduler and ping coverage and component tests for sign-in, the dashboard, and monitor detail. | The DNS mock was narrowed to the all-address lookup overload. A scoped observer stub let the detail table run under jsdom, and login queries were matched to the rendered labels. |
