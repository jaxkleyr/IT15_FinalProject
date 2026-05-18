# Reading & Interpreting Logs

This guide helps you understand what the logs are telling you when something goes wrong.

---

## Where to Find Logs

### Azure App Service

1. **Via Azure Portal:**
   - App Service → **Log Stream** (real-time)
   - App Service → **Diagnose and solve problems** → **Application Logs**

2. **Via Kudu Console:**
   - `https://<app-name>.scm.azurewebsites.net`
   - Go to **Debug Console** → **PowerShell** or **Bash**
   - `cd site\wwwroot\logs`
   - `dir` (list files)
   - `type stdout_<timestamp>.log` (read log)

3. **Via Azure CLI:**
   ```bash
   az webapp log tail --name <APP> --resource-group <RG>
   ```

### runasp.net or IIS

1. **Via Control Panel:**
   - **Log Stream** (if available)
   - **Error Logs** folder

2. **Via FTP:**
   - Navigate to `wwwroot/logs/`
   - Download `stdout_*.log` files

3. **In Kudu Console:**
   - `cd wwwroot\logs`
   - `type stdout_*.log`

---

## Common Log Patterns & What They Mean

### Pattern 1: Missing Configuration

```
[14:32:15 ERR] An exception occurred while activating dependencies for controller 'AuthController'
...
System.InvalidOperationException: Jwt:Key is not configured.
   at Program.<Main>$() in Program.cs:line 81
```

**What it means:** The app tried to start but found that `Jwt:Key` is not set in App Settings or `appsettings.json`.

**Action:**
```bash
az webapp config appsettings set --name <APP> --resource-group <RG> \
  --settings "Jwt:Key=<32+-char-secret>"
az webapp restart --name <APP> --resource-group <RG>
```

---

### Pattern 2: Database Connection Failure

```
[14:32:18 ERR] An error occurred while opening the connection:
System.Data.SqlClient.SqlException: Login failed for user 'dbuser'
   at System.Data.SqlClient.SqlInternalConnectionTds.LoginFailure(...)
```

**What it means:** The database connection string is incorrect or database credentials are wrong.

**Action:**
1. Verify connection string in App Settings:
   ```bash
   az webapp config appsettings list --name <APP> --resource-group <RG> | grep -i connection
   ```
2. Test connection directly:
   ```bash
   sqlcmd -S <server> -U <user> -P <password> -d <database> -Q "SELECT 1"
   ```
3. If using Managed Identity, verify permissions:
   ```sql
   -- In SQL Management Studio
   SELECT * FROM sys.database_principals WHERE name = '<AppServiceName>'
   ```

---

### Pattern 3: Firewall Blocked Connection

```
[14:32:19 ERR] A network-related or instance-specific error occurred while establishing a connection to SQL Server. The server was not found or was not accessible.
Timeout expired. The timeout period elapsed prior to completion of the operation or the database server is not responding.
```

**What it means:** The app cannot reach the database server. Likely causes:
- Database server firewall blocking the connection
- Database server is down
- Wrong hostname in connection string

**Action:**
```bash
# Add firewall rule to allow App Service
az sql server firewall-rule create --resource-group <RG> --server <SERVER> \
  --name "AllowAppService" --start-ip-address 0.0.0.0 --end-ip-address 255.255.255.255

# Or, add specific App Service outbound IP
# Get App Service outbound IPs:
az webapp show --name <APP> --resource-group <RG> --query possibleOutboundIpAddresses
```

---

### Pattern 4: Redis Connection Warning (Non-Fatal)

```
[14:32:20 WRN] Redis connection failed; rate-limiting will use in-memory cache (single-instance only)
StackExchange.Redis.TimeoutException: EndPoint 'redis.azure.com:6379' did not respond within the specified timeout period
```

**What it means:** Redis is not reachable, but the app **continues normally** using in-memory cache.

**Action (Optional — only if you want Redis):**
1. Verify Redis connection string in App Settings
2. Check if Azure Cache for Redis is running and reachable
3. If you don't need Redis, this warning is harmless

---

### Pattern 5: Successful Startup

```
[14:32:10 INF] Starting IT15_Backend application...
[14:32:10 INF] Environment: Production
[14:32:10 INF] Configuration sources: appsettings.json, appsettings.Production.json, environment variables
[14:32:10 INF] JWT configured: Issuer=PoseraBackend, Audience=PoseraFrontend
[14:32:11 INF] Redis connected successfully
[14:32:12 INF] Application started. Listening on http://0.0.0.0:80
```

**What it means:** Application is running successfully.

**Action:** Test it:
```bash
curl https://<your-app>.azurewebsites.net/
# Expected: "Status: API is running successfully!"
```

---

### Pattern 6: Rate-Limit Escalation (Expected)

```
[14:35:22 WRN] RateLimit Level4 ban applied: ip:203.0.113.42 Path=/api/auth/login Violations=18 BanSeconds=7200
```

**What it means:** An IP address exceeded rate-limit thresholds and was temporarily banned for 2 hours (7200 seconds).

**Action:** 
- This is **expected behavior** — the rate-limiter is working
- If legitimate users are being blocked, adjust thresholds in `docs/rate_limit_policy.json`

---

### Pattern 7: Database Schema Migration

```
[14:32:15 INF] An error occurred while running startup schema check / data cleanup.
System.Data.SqlClient.SqlException: Cannot find object 'dbo.Users' or you do not have permission
```

**What it means:** The database schema is not initialized (tables don't exist yet).

**Action:**
1. Run migrations manually:
   ```bash
   cd IT15_Backend/IT15_Backend
   dotnet ef database update
   ```
2. Or, ensure initial database setup runs (may require admin access)

---

## Log Levels & What They Mean

| Level | Severity | Example | Action Required |
|-------|----------|---------|-----------------|
| **ERR** (Error) | Critical | "Jwt:Key is not configured" | **Yes** — fix config |
| **WRN** (Warning) | Important | "Redis connection failed" | Optional — depends on feature |
| **INF** (Information) | Normal | "JWT configured: ..." | No — informational |
| **DBG** (Debug) | Low | "Route matched: GET /" | No — development only |

---

## Searching Logs for Issues

### Common Search Patterns

```bash
# Find all errors
grep "ERR" logs/stdout_*.log

# Find all warnings
grep "WRN" logs/stdout_*.log

# Find database errors
grep -i "sql\|database" logs/stdout_*.log

# Find authentication errors
grep -i "jwt\|auth\|token" logs/stdout_*.log

# Find rate-limit bans
grep "Level4 ban" logs/stdout_*.log

# Find specific user/IP
grep "203.0.113.42" logs/stdout_*.log
```

---

## Timestamp & Correlation

Logs include **timestamps** and optionally a **Correlation ID** to trace a single request:

```
[2024-05-01 14:35:22.123 UTC] [Correlation: {57abc123-...}] [INF] GET /api/users completed in 45ms
[2024-05-01 14:35:22.168 UTC] [Correlation: {57abc123-...}] [INF] Response: 200 OK
```

Use the correlation ID to group related log entries:
```bash
grep "57abc123" logs/stdout_*.log
```

---

## Performance Insights from Logs

### Slow Requests

```
[14:35:22 INF] GET /api/reports completed in 2341ms (SLOW)
```

**What it means:** Request took >2 seconds. Possible causes:
- Complex database query
- External API call
- Rate-limit throttle

**Action:** Review request logs and database query performance.

---

### Rate-Limit Throttle

```
[14:35:22 DBG] Rate-limit triggered: Level 2 (Throttle). Backoff: 600 seconds
```

**What it means:** Client is being throttled. Expected behavior if client exceeds limits.

---

## Exporting Logs for Analysis

### Azure Log Analytics

```bash
# Export last 24h of logs to CSV
az monitor metrics list --resource <APP-RESOURCE-ID> \
  --interval PT1H --start-time 2024-05-01T00:00:00Z > logs.json
```

### Local Analysis

```bash
# Combine all logs into one file
cat logs/stdout_*.log > all_logs.txt

# Extract only errors
grep "ERR" all_logs.txt > errors.txt

# Get unique errors
sort errors.txt | uniq -c | sort -rn
```

---

## When to Escalate

Contact your hosting provider if you see:

1. **Database server is down:**
   ```
   Timeout expired. The timeout period elapsed...
   ```

2. **Out of storage:**
   ```
   No space left on device
   ```

3. **Out of memory:**
   ```
   OutOfMemoryException
   ```

4. **Persistent 500 errors with no clear cause:**
   - Ensure all logs are being captured
   - Export logs and analyze with hosting provider

---

## Tips for Effective Troubleshooting

1. **Always enable stdout logging FIRST** before investigating
2. **Look for the FIRST error** in the log, not the last
3. **Check timestamps** — logs are chronological
4. **Search for stack traces** — they show the exact code line that failed
5. **Compare successful vs. failed deploys** — logs should show what changed
6. **Set log level to Debug during investigation**, then return to Information for production

---

## References

- [TROUBLESHOOT_500_30_ERROR.md](TROUBLESHOOT_500_30_ERROR.md) — Full diagnostic guide
- [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) — Deployment steps
- [DEPLOYMENT_QUICK_REFERENCE.md](DEPLOYMENT_QUICK_REFERENCE.md) — Quick fixes

