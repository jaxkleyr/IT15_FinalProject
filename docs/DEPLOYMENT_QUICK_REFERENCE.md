# IT15_Backend Deployment Quick Reference

## 500.30 Error — Quick Fix Checklist

```
1. Enable logs:
   - Set stdoutLogEnabled="true" in web.config
   - Ensure logs/ folder exists
   - Check Log Stream / stdout_*.log

2. Check App Settings (most common failure):
   □ ConnectionStrings:DefaultConnection = <valid-connection>
   □ Jwt:Key = <32+ character secret>
   □ Jwt:Issuer = PoseraBackend
   □ Jwt:Audience = PoseraFrontend
   □ ASPNETCORE_ENVIRONMENT = Production

3. Test database:
   sqlcmd -S <host> -U <user> -P <pwd> -d <db> -Q "SELECT 1"

4. Test connection string (with exact string from App Settings):
   # In Kudu console: cd site\wwwroot && dotnet IT15_Backend.dll
```

---

## Publishing Commands

### Self-Contained (Recommended)
```bash
cd IT15_Backend/IT15_Backend
dotnet publish -c Release -r win-x64 --self-contained
# Upload: bin/Release/net8.0/win-x64/publish
```

### Framework-Dependent (If .NET 8 installed on server)
```bash
dotnet publish -c Release
# Upload: bin/Release/net8.0/publish
```

---

## Azure CLI Quick Deploy

```bash
# Set App Settings
az webapp config appsettings set --name <APP> --resource-group <RG> --settings \
  "ConnectionStrings:DefaultConnection=Server=tcp:...;Encrypt=True;" \
  "Jwt:Key=<secret>" \
  "Jwt:Issuer=PoseraBackend" \
  "Jwt:Audience=PoseraFrontend" \
  "ASPNETCORE_ENVIRONMENT=Production"

# Restart
az webapp restart --name <APP> --resource-group <RG>

# View logs
az webapp log tail --name <APP> --resource-group <RG>

# Get status
az webapp show --name <APP> --resource-group <RG> --query state
```

---

## Common Errors & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| "Jwt:Key is not configured" | Missing JWT secret in App Settings | Add `Jwt:Key=<secret>` to App Settings |
| "Timeout expired" database | Connection string wrong or firewall | Verify connection string; check DB firewall rules |
| "Access denied" database | Wrong credentials or no permission | Check username/password; verify DB user role |
| "Could not load type" | .NET version mismatch | Use self-contained deployment or check host .NET version |
| Rate-limit not working | Redis not configured | Leave `Redis:ConnectionString` empty or add Redis connection |

---

## Verify Deployment

```bash
# Health check
curl https://myposera-api.azurewebsites.net/

# Headers (check rate-limit)
curl -i https://myposera-api.azurewebsites.net/ | grep -i x-ratelimit

# Login test
curl -X POST https://myposera-api.azurewebsites.net/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password"}'
```

---

## Key Vault Setup (Secure)

```bash
# Create vault
az keyvault create --name myposera-kv --resource-group <RG>

# Add secret
az keyvault secret set --vault-name myposera-kv --name JwtKey --value "$(openssl rand -hex 32)"

# Grant access to App Service
IDENTITY=$(az webapp identity show --name <APP> --resource-group <RG> --query principalId -o tsv)
az keyvault set-policy --vault-name myposera-kv --object-id $IDENTITY --secret-permissions get list

# Set App Setting with Key Vault reference
az webapp config appsettings set --name <APP> --resource-group <RG> --settings \
  "Jwt:Key=@Microsoft.KeyVault(SecretUri=https://myposera-kv.vault.azure.net/secrets/JwtKey)"
```

---

## Logs Location

| Platform | Log Path |
|----------|----------|
| **Azure App Service** | Log Stream or `/logFiles/Application` (via Kudu) |
| **runasp.net** | `logs/stdout_*.log` or control panel **Error Logs** |
| **Local (Kudu)** | `site\wwwroot\logs\stdout_*.log` |
| **Local Dev** | Console output (`dotnet run`) |

---

## Rate-Limit Headers (Test)

```
X-RateLimit-Limit: 1000         # Max requests allowed
X-RateLimit-Remaining: 998      # Requests left
Retry-After: 60                 # Seconds to wait if rate-limited
```

---

## Important Files

- `docs/TROUBLESHOOT_500_30_ERROR.md` — Full error diagnostics
- `docs/DEPLOYMENT_GUIDE.md` — Step-by-step deployment
- `docs/AZURE_APP_SETTINGS.md` — App Settings reference
- `docs/AZURE_KEY_VAULT_SETUP.md` — Key Vault setup
- `web.config` — Stdout logging, hosting config

---

## SLA / Performance Targets

| Metric | Target | Notes |
|--------|--------|-------|
| Health endpoint response | <100ms | No DB access |
| Login response | <500ms | DB + JWT + rate-limit |
| Rate-limit overhead | <10ms | Redis or in-memory |
| 99.5% uptime | Required | Auto-restart on crash |

---

## Emergency Contacts

- **Database admin:** Configure Azure SQL firewall
- **App Service admin:** Restart via Azure Portal
- **DNS/CDN:** Check CNAME records point to app URL
- **Error logs:** Always enable stdout logging first

