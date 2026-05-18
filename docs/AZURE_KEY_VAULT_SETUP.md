# Azure Key Vault Setup & Configuration

This guide explains how to set up Azure Key Vault for secrets management and integrate it with your App Service.

## Why Key Vault?
- Centralized secret management (connection strings, API keys, JWT secrets)
- Access control via RBAC
- Audit logging and monitoring
- Integration with App Service via Azure Identity

## Step 1: Create an Azure Key Vault

```bash
az keyvault create \
  --resource-group <RG> \
  --name <vault-name> \
  --location <region>
```

## Step 2: Add Secrets to Key Vault

Store your sensitive values:

```bash
az keyvault secret set \
  --vault-name <vault-name> \
  --name DbConnectionString \
  --value "Server=tcp:<server>.database.windows.net,1433;Initial Catalog=<db>;..."

az keyvault secret set \
  --vault-name <vault-name> \
  --name JwtKey \
  --value "<32+-char-strong-secret>"

az keyvault secret set \
  --vault-name <vault-name> \
  --name RedisConnectionString \
  --value "<redis-host>:<port>,password=<password>"
```

## Step 3: Grant App Service Access to Key Vault

Assign the App Service a managed identity and grant it access:

```bash
# Enable managed identity on App Service
az webapp identity assign \
  --name <APP_NAME> \
  --resource-group <RG>

# Grant access to Key Vault
IDENTITY_ID=$(az webapp identity show --name <APP_NAME> --resource-group <RG> --query principalId -o tsv)

az keyvault set-policy \
  --vault-name <vault-name> \
  --object-id $IDENTITY_ID \
  --secret-permissions get list
```

## Step 4: Reference Secrets in App Settings

Add App Settings that reference Key Vault values:

```bash
az webapp config appsettings set \
  --name <APP_NAME> \
  --resource-group <RG> \
  --settings \
  "ConnectionStrings:DefaultConnection=@Microsoft.KeyVault(SecretUri=https://<vault-name>.vault.azure.net/secrets/DbConnectionString)" \
  "Jwt:Key=@Microsoft.KeyVault(SecretUri=https://<vault-name>.vault.azure.net/secrets/JwtKey)" \
  "Redis:ConnectionString=@Microsoft.KeyVault(SecretUri=https://<vault-name>.vault.azure.net/secrets/RedisConnectionString)"
```

## Step 5: Configure Local Development (Optional)

For local development, use `dotnet user-secrets`:

```bash
cd IT15_Backend/IT15_Backend
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "..."
dotnet user-secrets set "Jwt:Key" "..."
dotnet user-secrets set "Redis:ConnectionString" ""
```

Or use `appsettings.Development.json` (keep out of version control):

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=...;"
  },
  "Jwt": {
    "Key": "<dev-secret>"
  },
  "Redis": {
    "ConnectionString": ""
  }
}
```

## Step 6: Ensure Azure Identity NuGet is Available (Optional Enhancement)

For automatic Key Vault binding via `Azure.Identity`:

```bash
cd IT15_Backend/IT15_Backend
dotnet add package Azure.Identity
dotnet add package Azure.Security.KeyVault.Secrets
```

Then in `Program.cs`:

```csharp
var keyVaultUrl = new Uri($"https://{keyVaultName}.vault.azure.net");
builder.Configuration.AddAzureKeyVault(keyVaultUrl, new DefaultAzureCredential());
```

## Monitoring & Auditing

View access logs in Key Vault:

```bash
az monitor diagnostic-settings create \
  --resource /subscriptions/<sub>/resourceGroups/<RG>/providers/Microsoft.KeyVault/vaults/<vault-name> \
  --name kv-audit-logs \
  --logs '[{"category":"AuditEvent","enabled":true}]' \
  --workspace /subscriptions/<sub>/resourceGroups/<RG>/providers/Microsoft.OperationalInsights/workspaces/<workspace>
```

## Rotation & Best Practices

1. **Rotate secrets regularly** — use `az keyvault secret set` to update secrets and restart App Service.
2. **Use short TTL for sensitive operations** — store temporary tokens with expiration.
3. **Monitor unauthorized access** — alert on secret retrieval failures.
4. **Use separate vaults for environments** — dev, staging, production each with their own vault.

## Troubleshooting

- **"Unauthorized" error in App Service** → Verify managed identity RBAC in Key Vault.
- **Secrets not loading locally** → Ensure `dotnet user-secrets init` and environment variables.
- **Performance issues** → Key Vault caches secrets; restart App Service to refresh.

