## Consecutive Rate Limiting — SOP

Objective: Define a defense-in-depth procedure for handling repeated rate-limit violations to prevent brute force, credential stuffing, and DoS while preserving legitimate user experience.

Scope: Applies to all public-facing APIs, with stricter controls on authentication, password reset, and other sensitive endpoints.

1. Escalation Matrix (Standard Thresholds)
- Level 1 — Warning: Trigger: 1–3 violations in 5 minutes. Action: Return HTTP 429 with `Retry-After` header and headers `X-RateLimit-Limit` and `X-RateLimit-Remaining`.
- Level 2 — Throttling: Trigger: 5 violations in 10 minutes. Action: Apply exponential backoff; force minimum cooldown 5–15 minutes.
- Level 3 — Challenge: Trigger: 10+ violations (rolling window). Action: Require CAPTCHA or re-authentication (MFA). Continue returning 429 until challenge completion.
- Level 4 — Temporary Ban: Trigger: Persistent violations after challenge or clear policy breach. Action: Automatic IP-level block for 1–24 hours; persist ban in blocklist; create SIEM event and escalate to SOC for correlated patterns.

2. Required Technical Headers
- X-RateLimit-Limit: The maximum number of requests allowed in the period.
- X-RateLimit-Remaining: How many requests the user has left.
- Retry-After: The exact number of seconds the user must wait before trying again.
- Optional: X-RateLimit-Reset (epoch seconds when window resets); X-RateLimit-Scope (per-IP/per-user/per-api-key).

3. Security Hardening Requirements
- Context-Aware Limiting: Classify endpoints as `cheap` vs `expensive`. Authentication endpoints must have stricter limits (example: Login = 5 attempts / 15 minutes per account + per-IP).
- Silent Failures vs Explicit: For sensitive endpoints (Password Reset), return constant-time responses and consistent messages to avoid account enumeration.
- Circuit Breaker Integration: If >10% of total traffic is hitting rate limits, engage Protected Mode to reduce concurrency and protect health endpoints.
- Fail-Safe Defaults: If the rate-limit store is unavailable, favor conservative defaults for sensitive endpoints.

4. Storage & Detection
- Use a low-latency distributed store (Redis with TTL keys recommended) for counters and sliding windows.
- Prefer sliding-window or token-bucket algorithms for fairness and burst handling.

5. Admin, Logging & SOC Protocol
- On Level 4 events log: Source IP, User Agent, API Key, Authenticated User ID, Endpoint, Request Headers, Timestamp, Violation Count, Action, Correlation ID.
- SIEM Alerting: If same IP range hits multiple accounts or endpoints, escalate to SOC and consider automated WAF rules.
- Review Process: Provide a documented "Request Review" flow for false positives and a human unban workflow with audit trail.

6. Monitoring & Metrics
- Metrics: rate_limit_hits, rate_limit_exceeded, blocked_ips_count, challenge_success_rate, circuit_breaker_engaged_count.
- Dashboards & Alerts: Alert on spikes in rate_limit_exceeded or circuit-breaker activation.

7. Implementation Guidance (ASP.NET Core)
- Implement middleware that: determines principal (IP/API Key/UserID), classifies endpoint cost, updates counters in Redis, chooses escalation actions, sets headers, and logs Level 4 events.

8. Testing & Validation
- Unit tests for counters, backoff calculations, and headers.
- Integration tests simulating distributed clients.
- Chaos testing for spikes to validate circuit-breaker behavior.

9. Operational Playbook
- When Level 4 fires: SOC runbook to confirm, correlate with WAF and network logs, and perform human review/unban if needed.

Retention & Privacy: Keep rate-limit logs for a rolling 90 days; redact PII when possible.

---
Files in this folder:
- rate_limit_policy.json — example machine-readable policy.
- rate_limit_policy.yaml — same policy in YAML.
- Middleware/RateLimitingMiddleware.cs — example ASP.NET Core middleware (Redis optional, falls back to in-memory cache).
