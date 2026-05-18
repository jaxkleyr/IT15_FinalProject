# HTTP Error 500.30 - ASP.NET Core App Failed to Start (Troubleshooting Guide)

**Symptom:** Application works locally but displays "HTTP Error 500.30 - ASP.NET Core app failed to start" after publishing to runasp.net or another hosting provider.

This error occurs when the application process crashes immediately during startup. The underlying error is hidden behind a generic message.

---

## ⚠️ PRIORITY: SSL/TLS Certificate Mismatch

**Symptom (What You're Seeing Now):**
- Browser error: "The security certificate presented by this server (posera-backend.runasp.net) was issued to a different server"
- Certificate issued by R13 (Let's Encrypt) or other CA
- Domain name doesn't match certificate CN (Common Name)
- This causes the app to fail startup with 500.30

**ROOT CAUSE:**
The certificate binding is incorrect. The server is presenting a certificate for Domain A, but the request is for Domain B.

**IMMEDIATE FIX for monste.runasp:**

### Primary: Update Domain Binding in runasp.net Control Panel
1. **Log in** to your monste.runasp control panel
2. Navigate to **SSL Certificates** or **Domain Management**
3. **Delete or unbind** the current SSL certificate from `posera-backend.runasp.net`
4. Click **"Issue Certificate"** or **"Generate SSL"** for `posera-backend.runasp.net`
5. If available, select **"Auto SSL"** or **"Let's Encrypt"** to auto-provision
6. Wait for confirmation (usually ~2-5 minutes)
7. **Restart your application** (look for "Restart App" button in the control panel)
8. Test by visiting `https://posera-backend.runasp.net` in your browser

### If AutoSSL Isn't Available:
1. Generate a **free Let's Encrypt certificate** externally (certbot)
2. Upload the certificate files (.crt, .key) to the runasp.net control panel
3. Bind them to `posera-backend.runasp.net`
4. Restart the app

### Temporary Testing (Skip to Production):
If you need to test immediately without fixing the certificate:
1. Edit [Program.cs](Program.cs#L339) and comment out HTTPS redirection:
   ```csharp
   // app.UseHttpsRedirection(); // Temporarily disabled for testing
   ```
2. Publish and test on `http://posera-backend.runasp.net` (not `https://`)
3. **Re-enable this line** before final deployment: `app.UseHttpsRedirection();`

---

## Quick Diagnostic: Enable Stdout Logging

**This is the FIRST step — do this to see the actual error.**

### Option 1: Via Control Panel (Easiest)
1. Log into your hosting control panel (runasp.net, etc.)
2. Navigate to: **App Service** → **App Service Logs** or **Diagnostic Settings**
3. Enable:
   - **Application Logging (Filesystem)** ← Check this
   - **Detailed error messages** ← Check this
   - **Failed request tracing** ← Check this (if available)
4. Click **Save**
5. Go to **Log Stream** to watch real-time logs
6. Restart the app and observe the exception message

### Option 2: Via Web.config (Already Enabled)
The `web.config` in the published folder already has:
```xml
<aspNetCore processPath="dotnet" arguments=".\IT15_Backend.dll" stdoutLogEnabled="true" stdoutLogFile=".\logs\stdout" hostingModel="inprocess" />
```
Ensure the `logs` folder exists in your app root directory via FTP/SFTP or Kudu.

### Option 3: Via Kudu Console
1. Navigate to: `https://<your-app>.scm.azurewebsites.net` (or your host's Kudu URL)
2. Go to: **Debug Console** → **CMD** or **PowerShell**
3. Navigate to `site\wwwroot`
4. Create folder: `mkdir logs` (if it doesn't exist)
5. Edit `web.config` and set `stdoutLogEnabled="true"`
6. Restart the app in Azure Portal

---

## Common Causes & Solutions

### 1. **Missing Required Configuration (Most Common)**

**Symptom:** 
- Error: `Jwt:Key is not configured` or similar
- This happens because `appsettings.json` has placeholder values that don't match your environment

**Fix:**
Ensure ALL of the following are set in your hosting control panel's **Application Settings** (or **Environment Variables**):

```
ConnectionStrings:DefaultConnection = <your-production-database-connection-string>
Jwt:Key = <32+-character-secret-key>
Jwt:Issuer = PoseraBackend
Jwt:Audience = PoseraFrontend
Redis:ConnectionString = <redis-connection-or-leave-empty>
ASPNETCORE_ENVIRONMENT = Production
```

**How to set in Azure App Service:**
```bash
az webapp config appsettings set --name <APP_NAME> --resource-group <RG> --settings \
  "ConnectionStrings:DefaultConnection=Server=tcp:<server>.database.windows.net,1433;Initial Catalog=<db>;User ID=<user>;Password=<pwd>;Encrypt=True;" \
  "Jwt:Key=<your-secret-key>" \
  "Jwt:Issuer=PoseraBackend" \
  "Jwt:Audience=PoseraFrontend" \
  "ASPNETCORE_ENVIRONMENT=Production"
```

**For Key Vault references (recommended):**
```bash
az webapp config appsettings set --name <APP_NAME> --resource-group <RG> --settings \
  "ConnectionStrings:DefaultConnection=@Microsoft.KeyVault(SecretUri=https://<vault>.vault.azure.net/secrets/DbConnection)" \
  "Jwt:Key=@Microsoft.KeyVault(SecretUri=https://<vault>.vault.azure.net/secrets/JwtKey)"
```

---

### 2. **Database Connection Failure**

**Symptom:**
- Error: `Cannot connect to server...` or `Connection timeout`
- Firewall block from server to database

**Fix:**

1. **Verify connection string in App Settings** — Test locally with the exact same string:
   ```bash
   # PowerShell
   sqlcmd -S <server> -U <user> -P <password> -d <database> -Q "SELECT 1"
   ```

2. **Check database firewall (Azure SQL)**:
   ```bash
   az sql server firewall-rule create --resource-group <RG> --server <SERVER> \
     --name "AllowAppService" --start-ip-address 0.0.0.0 --end-ip-address 255.255.255.255
   # OR: Add specific outbound IP of App Service
   ```

3. **Verify TLS requirement** — Connection string must have:
   ```
   Encrypt=True;TrustServerCertificate=False;
   ```
   The code checks this and will fail startup if Encrypt=False.

4. **Test from Kudu Console**:
   ```
   cd site\wwwroot
   dotnet IT15_Backend.dll
   # Watch for database connection errors in console output
   ```

---

### 3. **Missing .NET Runtime (Self-Contained Deployment)**

**Symptom:**
- Error: `The specified framework version '8.0.X' was not found`
- Hosting provider's .NET version doesn't match your app

**Fix (Recommended for runasp.net):**

Publish as **Self-Contained**:

```bash
dotnet publish -c Release -r win-x64 --self-contained
```

This includes the entire .NET 8 runtime, so no dependency on server's .NET installation.

**Or, check your hosting provider's available runtimes** and adjust your `.csproj`:
```xml
<TargetFramework>net7.0</TargetFramework>  <!-- If server has .NET 7 but not 8 -->
```

---

### 4. **Redis Connection Failed (Non-Critical)**

**Symptom:**
- Startup still works, but rate-limiting falls back to in-memory
- Error in logs: `Redis connection failed`

**Fix:**
- This is **not fatal** — the app continues with in-memory caching (slower, single-instance only)
- If you have `Redis:ConnectionString` set, ensure Azure Cache for Redis is reachable:
  ```bash
  az redis create --resource-group <RG> --name <redis-name> --sku basic
  # Copy the connection string and add to App Settings
  ```
- If you don't need Redis, leave `Redis:ConnectionString` empty in App Settings

---

### 5. **Insufficient Permissions / Managed Identity Issue**

**Symptom:**
- App runs but crashes when accessing database
- Error: `Access denied` or `Login failed for user`

**Fix (for Azure SQL with Managed Identity):**

```bash
# Enable managed identity on App Service
az webapp identity assign --name <APP_NAME> --resource-group <RG>

# Get the object ID
IDENTITY=$(az webapp identity show --name <APP_NAME> --resource-group <RG> --query principalId -o tsv)

# Grant database access (replace variables)
az sql server ad-admin create --resource-group <RG> --server <SERVER> \
  --display-name "AppService Identity" --object-id $IDENTITY --identity-type Application

# In SQL, grant permissions:
CREATE USER [<APP_NAME>] FROM EXTERNAL PROVIDER;
ALTER ROLE db_owner ADD MEMBER [<APP_NAME>];
```

---

### 6. **Configuration with Key Vault but Managed Identity Not Assigned**

**Symptom:**
- Error: `Unauthorized` when accessing Key Vault secrets

**Fix:**
```bash
# Enable managed identity
az webapp identity assign --name <APP_NAME> --resource-group <RG>

# Grant Key Vault access
IDENTITY=$(az webapp identity show --name <APP_NAME> --resource-group <RG> --query principalId -o tsv)
az keyvault set-policy --vault-name <VAULT> --object-id $IDENTITY --secret-permissions get list
```

---

## Deployment Checklist

Before publishing, verify:

- [ ] **appsettings.json** has placeholder `__DB_SERVER__`, `__JWT_KEY__` values (not actual secrets)
- [ ] **web.config** has `stdoutLogEnabled="true"` and `.\logs` folder exists or will be created
- [ ] **Connection string** is correct and database allows connections from server
- [ ] **Jwt:Key** is set to a 32+ character secret (use Key Vault for production)
- [ ] **ASPNETCORE_ENVIRONMENT** is set to `Production`
- [ ] **.NET runtime version** matches hosting provider or use self-contained deployment
- [ ] **Managed identity** is assigned and has required permissions (if using Key Vault/Managed Identity auth)
- [ ] **Firewall rules** allow App Service to reach database

---

## Debugging with Kudu Console

1. **SSH/RDP into Kudu**:
   - Navigate to: `https://<your-app>.scm.azurewebsites.net`
   - Go to: **Bash** or **PowerShell** console

2. **Manually run the app to see errors**:
   ```
   cd site\wwwroot
   set ASPNETCORE_ENVIRONMENT=Production
   dotnet IT15_Backend.dll 2>&1
   ```

3. **Check stdout logs**:
   ```
   dir logs
   type logs\stdout_<timestamp>.log
   ```

4. **Check environment variables**:
   ```
   set | findstr "ConnectionStrings Jwt Redis"
   ```

---

## Log File Examples

### Example 1: Missing Jwt:Key
```
Unhandled exception: System.InvalidOperationException: Jwt:Key is not configured.
   at Program.<Main>$() in Program.cs:line 81
   at System.Runtime.CompilerServices.AsyncMethodBuilderCore.Start[TStateMachine](TStateMachine& stateMachine)
```
**Action:** Add `Jwt:Key` to App Settings.

---

### Example 2: Database Connection Timeout
```
System.Data.SqlClient.SqlException: Timeout expired. The timeout period elapsed prior to completion of the operation or the database server is not responding.
   at System.Data.SqlClient.SqlInternalConnectionTds.LoginFailure(LoginFailureEventNotificationErrorCode loginFailureEventNotificationErrorCode, Exception exception)
```
**Action:** Check database server, firewall rules, and connection string.

---

### Example 3: Redis Connection Failure (Non-Fatal)
```
WARNING: Redis connection failed: EndPoint 'redis.azure.com:6379' did not respond within the specified timeout
```
**Action:** Not critical; app uses in-memory cache instead.

---

## Performance Tips

- **In-memory rate-limiting** (no Redis) works fine for single-instance deployments
- **Redis** is recommended for multi-instance deployments to share rate-limit state
- **Key Vault** adds ~100ms latency on first secret access; secrets are cached thereafter
- **Connection pooling**: SQL connection string should have `Min Pool Size=5;Max Pool Size=100;`

---

## Still Stuck?

1. **Enable stdout logging** and check the exception message
2. **Copy the full error stack trace** from logs
3. **Post the stack trace** — it will pinpoint the exact line of code failing
4. **Check GitHub Actions CI logs** — run tests locally to catch issues before publishing

See also: `docs/AZURE_APP_SETTINGS.md` and `docs/AZURE_KEY_VAULT_SETUP.md` for full configuration guides.

