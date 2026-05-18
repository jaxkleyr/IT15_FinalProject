# Deployment Guide: Publishing IT15_Backend to Production

This guide walks through publishing the IT15_Backend application to runasp.net or any other hosting provider.

---

## Pre-Deployment Checklist

- [ ] Verify `appsettings.json` contains only **placeholder** values (no real secrets)
- [ ] Ensure `web.config` has `stdoutLogEnabled="true"` for diagnostics
- [ ] Build and test locally: `dotnet run` on port 5019
- [ ] Run integration tests: `dotnet test tests/IT15_Backend.IntegrationTests/`
- [ ] Verify database migrations run successfully on local database
- [ ] Prepare production connection string, JWT secret, and Redis connection (if using)

---

## Step 1: Create Azure Resources (Recommended)

### Option A: Azure App Service (Recommended for Managed Services)

```bash
# Create Resource Group
az group create --name myposera-rg --location eastus

# Create App Service Plan (B1 = $10/month, suitable for most apps)
az appservice plan create --name myposera-plan --resource-group myposera-rg --sku B1 --is-linux

# Create App Service
az webapp create --resource-group myposera-rg --plan myposera-plan --name myposera-api --runtime "DOTNETCORE:8.0"

# Enable managed identity (for Key Vault access)
az webapp identity assign --name myposera-api --resource-group myposera-rg
```

### Option B: runasp.net (No Extra Setup)
- Sign up at runasp.net
- Get FTP credentials from control panel
- Proceed to **Step 2** (Publish)

---

## Step 2: Publish the Application

### Method 1: Self-Contained Deployment (Recommended for runasp.net)

**Advantage:** Includes .NET runtime; works on any server without .NET pre-installed.

```bash
cd IT15_Backend/IT15_Backend

# Publish for Windows x64
dotnet publish -c Release -r win-x64 --self-contained -p:PublishSingleFile=true

# Output: bin/Release/net8.0/win-x64/publish
# Size: ~150-200 MB (includes entire .NET runtime)
```

Then upload entire `publish` folder to your host via FTP.

---

### Method 2: Framework-Dependent Deployment (Faster, Smaller)

**Advantage:** Smaller package (~20 MB); requires .NET 8 runtime on server.

```bash
cd IT15_Backend/IT15_Backend

# Check that your host has .NET 8 installed first
dotnet publish -c Release

# Output: bin/Release/net8.0/publish
# Size: ~20-30 MB
```

---

### Method 3: Using Visual Studio Publish Wizard (GUI)

1. Right-click project → **Publish**
2. Select target: **Folder** or **Azure App Service**
3. Configure publish settings in UI
4. Click **Publish**

---

## Step 3: Upload to Hosting Provider

### For runasp.net (via File Manager or FTP):

1. **Via FTP:**
   ```bash
   # Using Windows Command Line
   ftp -s:ftpcommands.txt <ftp-host>
   
   # Content of ftpcommands.txt:
   # open <ftp-host>
   # <username>
   # <password>
   # cd public_html
   # mput bin/Release/net8.0/publish/*
   # quit
   ```

2. **Via File Manager (Control Panel):**
   - Upload entire `publish` folder to `public_html` or `wwwroot`
   - Ensure folder structure: `public_html/publish/IT15_Backend.dll` etc.

3. **Ensure `logs` folder exists:**
   ```
   public_html/logs/
   ```

### For Azure App Service (via Git or Direct Deploy):

```bash
# Connect to Azure repository
az webapp deployment source config-local-git --name myposera-api --resource-group myposera-rg

# Deploy using git
git remote add azure <repo-url>
git push azure main  # or your branch

# OR use dotnet CLI
dotnet publish --configuration Release
az webapp deployment source config-zip --resource-group myposera-rg --name myposera-api --src-path <path-to-zip>
```

---

## Step 4: Configure Application Settings

### For runasp.net (via Control Panel):

1. Go to **App Settings** or **Environment Variables** section
2. Add each setting:

```
Name: ConnectionStrings:DefaultConnection
Value: Server=tcp:<your-db-server>.database.windows.net,1433;Initial Catalog=<db>;User ID=<user>;Password=<password>;Encrypt=True;TrustServerCertificate=False;

Name: Jwt:Key
Value: <generate-a-random-32+-char-secret>

Name: Jwt:Issuer
Value: PoseraBackend

Name: Jwt:Audience
Value: PoseraFrontend

Name: Redis:ConnectionString
Value: <optional-redis-connection-or-leave-empty>

Name: ASPNETCORE_ENVIRONMENT
Value: Production
```

### For Azure App Service (via Azure Portal or CLI):

```bash
az webapp config appsettings set --resource-group myposera-rg --name myposera-api --settings \
  "ConnectionStrings:DefaultConnection=Server=tcp:...;Encrypt=True;" \
  "Jwt:Key=$(openssl rand -hex 32)" \
  "Jwt:Issuer=PoseraBackend" \
  "Jwt:Audience=PoseraFrontend" \
  "ASPNETCORE_ENVIRONMENT=Production"
```

Or use **Key Vault** (more secure):

```bash
# Create Key Vault
az keyvault create --resource-group myposera-rg --name myposera-kv

# Add secrets
az keyvault secret set --vault-name myposera-kv --name DbConnectionString --value "Server=..."
az keyvault secret set --vault-name myposera-kv --name JwtKey --value "$(openssl rand -hex 32)"

# Grant App Service access
IDENTITY=$(az webapp identity show --name myposera-api --resource-group myposera-rg --query principalId -o tsv)
az keyvault set-policy --vault-name myposera-kv --object-id $IDENTITY --secret-permissions get list

# Configure App Settings with Key Vault references
az webapp config appsettings set --resource-group myposera-rg --name myposera-api --settings \
  "ConnectionStrings:DefaultConnection=@Microsoft.KeyVault(SecretUri=https://myposera-kv.vault.azure.net/secrets/DbConnectionString)" \
  "Jwt:Key=@Microsoft.KeyVault(SecretUri=https://myposera-kv.vault.azure.net/secrets/JwtKey)"
```

---

## Step 5: Test the Deployment

### Test Endpoint Health

```bash
# Replace with your actual URL
curl -i https://myposera-api.azurewebsites.net/
# Expected: 200 OK and "Status: API is running successfully!"

# Or
curl -i https://your-domain.runasp.net/
```

### Test Authentication Endpoint

```bash
curl -X POST https://myposera-api.azurewebsites.net/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password"}'
```

### Verify Rate Limiting

```bash
# Run the request 10 times rapidly
for i in {1..10}; do
  curl -i https://myposera-api.azurewebsites.net/ | grep -E "HTTP|X-RateLimit"
  sleep 0.1
done
# Should see X-RateLimit-* headers and 429 status after limit exceeded
```

---

## Step 6: Troubleshooting Deployment Issues

### 500.30 Error: "ASP.NET Core app failed to start"

See **[TROUBLESHOOT_500_30_ERROR.md](TROUBLESHOOT_500_30_ERROR.md)** for detailed diagnostics.

**Quick fix:**
1. Enable stdout logging in App Settings
2. Check the log file in `logs/stdout_*.log` or use Log Stream
3. Look for the actual error message (e.g., "Jwt:Key is not configured")

### Database Connection Timeout

```bash
# Test connection directly
sqlcmd -S <server> -U <user> -P <password> -d <database> -Q "SELECT 1"

# Check firewall rules
az sql server firewall-rule list --resource-group <RG> --server <SERVER>

# Add firewall rule for App Service outbound IP
az sql server firewall-rule create --resource-group <RG> --server <SERVER> \
  --name "AllowAppService" --start-ip-address 0.0.0.0 --end-ip-address 255.255.255.255
```

### Redis Connection Failure (Non-Critical)

Redis connection failure is not fatal — the app falls back to in-memory cache.

```bash
# Test Redis connection
redis-cli -h <redis-host> -p 6379 -a <password> PING
# Expected: PONG

# Check Azure Cache for Redis status
az redis show --name <redis-name> --resource-group <RG>
```

---

## Step 7: Enable Monitoring & Logging

### For Azure App Service:

```bash
# Enable Application Insights
az monitor app-insights component create \
  --app myposera-insights \
  --location eastus \
  --resource-group myposera-rg \
  --application-type web

# Connect to App Service
az webapp config appsettings set --resource-group myposera-rg --name myposera-api --settings \
  "APPINSIGHTS_INSTRUMENTATIONKEY=<instrumentation-key>"

# View logs
az webapp log tail --resource-group myposera-rg --name myposera-api
```

### For runasp.net:

1. Enable **Application Logging** in control panel
2. Watch **Log Stream** in real-time
3. Check **Error Logs** folder via FTP

---

## Step 8: Performance Optimization

### Connection Pooling (SQL Server)

In `ConnectionStrings:DefaultConnection`, add:
```
Min Pool Size=5;Max Pool Size=100;Connection Lifetime=300;
```

### Enable Gzip Compression

Add to `Program.cs`:
```csharp
app.UseResponseCompression();
```

### CDN for Static Assets (Optional)

If using Azure, enable Azure CDN for `wwwroot` files.

---

## Rollback / Disaster Recovery

### Backup Before Publishing

```bash
# Backup database
az sql db backup create --resource-group <RG> --server <SERVER> --name <DB>

# Backup app settings
az webapp config appsettings list --resource-group <RG> --name <APP> > app-settings-backup.json
```

### Quick Rollback

```bash
# Revert to previous version (if using git deployment)
git revert <commit-hash>
git push azure main

# Or delete app and redeploy
az webapp delete --name <APP> --resource-group <RG>
az webapp create --resource-group <RG> --plan <PLAN> --name <APP>
```

---

## Post-Deployment Checklist

- [ ] App is accessible via HTTPS (SSL/TLS enabled)
- [ ] Health endpoint returns 200 OK
- [ ] Rate-limiting headers present in responses
- [ ] Logging is captured (check logs or Log Stream)
- [ ] Database connections work (test via API)
- [ ] JWT tokens can be issued (test login endpoint)
- [ ] Error pages don't expose sensitive information
- [ ] CORS is configured correctly (frontend can connect)
- [ ] Backup of database and settings is taken
- [ ] Monitoring/alerting is enabled

---

## References

- [TROUBLESHOOT_500_30_ERROR.md](TROUBLESHOOT_500_30_ERROR.md) — Detailed error diagnostics
- [AZURE_APP_SETTINGS.md](AZURE_APP_SETTINGS.md) — App Settings reference
- [AZURE_KEY_VAULT_SETUP.md](AZURE_KEY_VAULT_SETUP.md) — Key Vault integration
- [RATE_LIMIT_MONITORING.md](RATE_LIMIT_MONITORING.md) — Monitoring rate-limit events
- [CONSECUTIVE_RATE_LIMITING_SOP.md](CONSECUTIVE_RATE_LIMITING_SOP.md) — Rate-limiting SOP

