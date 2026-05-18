# Rate Limit Monitoring & SIEM Integration

This document describes how to collect, forward, and monitor rate-limit events (warnings, throttles, challenges, bans) and integrate them into a SIEM (Security Information and Event Management) pipeline.

1) What to Log
- Timestamp (UTC)
- Source IP and X-Forwarded-For
- Principal (API key / user id)
- User-Agent
- Endpoint (path + method)
- Violation Count and Escalation Level (1-4)
- Action Taken (warn, throttle, challenge, ban)
- Ban duration (if any)
- Correlation ID / Request ID
- Any matched IP reputation tag or geo

2) Where to Send
- Application Insights (Azure) or stdout logs collected by App Service -> forwarded to Log Analytics
- For high-volume environments, stream logs to an Event Hub or Kafka topic and ingest into SIEM
- For smaller setups, forward App Service logs to a Log Analytics Workspace or 3rd-party SIEM (Splunk, Sumo Logic, Elastic SIEM)

3) Example Azure Flow
- Emit structured JSON logs from the middleware (ILogger with structured properties).
- Configure App Service Diagnostic Logs to send to a Log Analytics Workspace.
- In Log Analytics, create queries to detect spikes and generate alerts.
- Optionally, export alerts or raw events to an Event Hub for downstream SIEM ingestion.

4) Alerts & Dashboards
- Create alerts for:
  - sudden spike in `rate_limit_exceeded`
  - circuit-breaker engaged count > threshold
  - repeated Level 4 events from same IP range
- Dashboard widgets:
  - Top offending IPs (last 24h)
  - Escalation level distribution
  - Challenge success rate

5) SIEM Playbooks
- On Level 4 detection across many accounts, trigger automated playbook:
  - Enrich IP with threat intel
  - Auto-block via WAF or network ACL if reputation high
  - Create SOC ticket with evidence

6) Log Retention & Privacy
- Retain rate-limit logs (90 days) for investigations; redact PII when possible.

7) Example ILogger usage (pseudo-C#)
```
_logger.LogWarning("RateLimit: Level={Level} Principal={Principal} IP={IP} Path={Path} Violations={V}", level, principal, ip, path, violations);
```

8) Recommended Metrics (Prometheus / App Insights)
- `rate_limit_hit_total{level="1"|"2"|..."}`
- `rate_limit_ban_count`
- `rate_limit_challenge_success`

9) Operational Notes
- Ensure SIEM correlates with WAF and identity logs to identify multi-vector attacks.
- Provide SOC with a fast lookup tool (by IP or API key) to speed up triage.
