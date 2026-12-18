# 12 — Known Limitations & Future Work

## 1. Architectural & Design Limitations (By Design for Simplicity)

1. **In-Process Scheduler Does Not Scale Horizontally**
   - `node-cron` runs inside the single Node.js API process. Running multiple server instances behind a load balancer would cause duplicate pings for the same monitor.
   - *Future Fix*: Move scheduled jobs to a dedicated worker backed by Redis/BullMQ or a distributed lock.

2. **No Downtime Notifications / Alerts**
   - Users must open the dashboard to see that a monitor is `down`; there are no email, Slack, SMS, or webhook alerts.
   - *Future Fix*: Add an alert-dispatch service triggered on status transitions (`up` -> `down`).

3. **Single-Region Monitoring Only**
   - All pings originate from the single host running the backend server. Local network glitches on that host can cause false-positive downtime reports.
   - *Future Fix*: Deploy regional probe workers and require quorum before marking a service down.

4. **In-Memory Auth Rate Limiter Resets on Restart**
   - `rateLimitMiddleware.ts` stores IP request counters in Node.js memory. Restarting the server clears counters, and multiple instances do not share state.
   - *Future Fix*: Use a Redis-backed rate limiter store.

5. **SSRF DNS Rebinding & Redirect Trade-Offs**
   - `ssrfGuard.ts` resolves DNS before calling `axios.get` and disables redirects (`maxRedirects: 0`). A sophisticated attacker with a 0-second TTL DNS server could still attempt a DNS-rebinding attack between the check and the socket connect. Additionally, endpoints that legitimately redirect (`301`/`302`) are counted as `up` without verifying the redirect target.
   - *Future Fix*: Pin the resolved IP in a custom Node `http.Agent` `lookup` callback and validate each redirect hop.

6. **JWT Stored in `localStorage` & No Token Revocation**
   - Storing JWTs in `localStorage` is simple for an SPA, but exposes the token if an XSS vulnerability is ever introduced. Furthermore, logging out removes the token client-side without invalidating it server-side before `JWT_EXPIRES_IN`.
   - *Future Fix*: Migrate to `HttpOnly; Secure; SameSite=Strict` cookies with short-lived access tokens and refresh tokens.

7. **No Real-Time Dashboard Push**
   - The dashboard displays the state fetched on page load or manual refresh; it does not auto-stream updates via WebSockets or Server-Sent Events (SSE).

8. **HTTP GET Availability Only**
   - Monitors only perform `GET` requests and treat `200–399` as `up`. Custom HTTP methods, auth headers, JSON body assertions, and SSL certificate expiry checks are out of scope.

---

## 2. Observed During Verification

- The first Windows MongoDB test-binary download was large enough to dominate test setup time. The test runs used a cached binary once it was available.
- The dashboard needs a refresh to show a scheduled check that happened while the page was open. An on-demand check refreshes the detail metrics and history immediately.
