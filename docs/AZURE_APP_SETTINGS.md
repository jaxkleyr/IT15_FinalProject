# Recommended Azure App Settings and Commands

Add the following Application Settings in the Azure App Service (these override values in `appsettings.json`). Use the Azure Portal or `az` CLI.

Required keys (example names):
- `ConnectionStrings:DefaultConnection` — full SQL Server connection string. Example: `Server=tcp:<server>.database.windows.net,1433;Initial Catalog=<db>;Persist Security Info=False;User ID=<user>;Password=<password>;MultipleActiveResultSets=False;Encrypt=True;TrustServerCertificate=False;`.
- `Jwt:Key` — a strong secret (>=32 characters).
- `Jwt:Issuer` — e.g. `PoseraBackend`.
- `Jwt:Audience` — e.g. `PoseraFrontend`.
- `Seed:SuperAdminPassword` — initial super admin seed password if you want automatic seeding.
- `ASPNETCORE_ENVIRONMENT` — `Production` on the App Service.
- Optional: `PathBase` or `ASPNETCORE_PATHBASE` if deployed under a virtual directory.

Sample `az` commands (replace placeholders):
```bash
az webapp config appsettings set --name <APP_NAME> --resource-group <RG> --settings \
  "ConnectionStrings:DefaultConnection=Server=tcp:<server>.database.windows.net,1433;Initial Catalog=<db>;User ID=<user>;Password=<pwd>;Encrypt=True;" \
  "Jwt:Key=<your-32-plus-char-secret>" "Jwt:Issuer=PoseraBackend" "Jwt:Audience=PoseraFrontend"

az webapp restart --name <APP_NAME> --resource-group <RG>
```

Notes:
- Use Key Vault for secrets when possible and reference via `@Microsoft.KeyVault(SecretUri=...)` in App Settings.
- Ensure the database allows connections from outbound IPs of the App Service or use Private Endpoint.
- Enable Application Logging & Log Stream for troubleshooting (see RATE_LIMIT_MONITORING.md).
