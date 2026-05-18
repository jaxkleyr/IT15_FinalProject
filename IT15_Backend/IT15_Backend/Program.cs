using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using IT15_Backend.Data;
using IT15_Backend.Middleware;
using IT15_Backend.Services;
using StackExchange.Redis;

var builder = WebApplication.CreateBuilder(args);

// ==========================================
// Startup Diagnostics
// ==========================================
var startupLogger = LoggerFactory.Create(lb => lb.AddConsole()).CreateLogger<Program>();
startupLogger.LogInformation("Starting IT15_Backend application...");
startupLogger.LogInformation("Environment: {Environment}", builder.Environment.EnvironmentName);
startupLogger.LogInformation(
    "Configuration sources: appsettings.json, appsettings.{Environment}.json, environment variables",
    builder.Environment.EnvironmentName);

// ==========================================
// 1. Add Database Context
// ==========================================
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString) && !builder.Environment.IsEnvironment("Testing"))
{
    startupLogger.LogError("CRITICAL: ConnectionStrings:DefaultConnection is not configured.");
    throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured. Ensure it is set in App Settings or Key Vault.");
}

// Testing runs with an in-memory SQLite database so CI/local tests don't require a real SQL Server.
if (builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddDbContext<AppDbContext>(options => options.UseInMemoryDatabase("IT15_TestDb"));
}
else
{
    builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));
}

// ==========================================
// 2. Add CORS (Allows React to connect)
// ==========================================
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp",
        policy =>
        {
            // PRODUCTION: Secure CORS with dynamic origin checking
            // This approach works reliably with both WithOrigins and SetIsOriginAllowed
            policy.SetIsOriginAllowed(origin =>
                {
                    if (string.IsNullOrWhiteSpace(origin))
                        return false;

                    // Parse the origin URL
                    if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                        return false;

                    // Only allow HTTP and HTTPS
                    if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
                        return false;

                    var host = uri.Host.ToLowerInvariant();

                    // Allow localhost and 127.0.0.1 on any port (for development)
                    if (host == "localhost" || host == "127.0.0.1")
                        return true;

                    // Allow production frontend
                    if (origin == "https://posera.runasp.net")
                        return true;

                    // Allow backend (for same-origin calls)
                    if (origin == "https://posera-backend.runasp.net")
                        return true;

                    // Deny all other origins
                    return false;
                })
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        });
});

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    });

// ==========================================
// Configure Redis (optional) BEFORE builder.Build()
// ==========================================
var redisConn = builder.Configuration["Redis:ConnectionString"];
if (!string.IsNullOrWhiteSpace(redisConn))
{
    try
    {
        startupLogger.LogInformation("Attempting to connect to Redis...");
        var mux = StackExchange.Redis.ConnectionMultiplexer.Connect(redisConn);
        builder.Services.AddSingleton<StackExchange.Redis.IConnectionMultiplexer>(mux);
        startupLogger.LogInformation("Redis connected successfully");
    }
    catch (Exception ex)
    {
        startupLogger.LogWarning(ex, "Redis connection failed; rate-limiting will use in-memory cache (single-instance only)");
        // Don't throw; app continues with in-memory fallback
    }
}
else
{
    startupLogger.LogInformation("Redis not configured (Redis:ConnectionString is empty); using in-memory rate-limit cache");
}

// ==========================================
// JWT Authentication
// ==========================================
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) && !builder.Environment.IsEnvironment("Testing"))
{
    startupLogger.LogError("CRITICAL: Jwt:Key is not configured.");
    throw new InvalidOperationException("Jwt:Key is not configured. Ensure it is set in App Settings or Key Vault (minimum 32 characters).");
}
if (!string.IsNullOrWhiteSpace(jwtKey) && jwtKey.Length < 32)
{
    startupLogger.LogError("CRITICAL: Jwt:Key must be at least 32 characters. Current length: {KeyLength}", jwtKey.Length);
    throw new InvalidOperationException($"Jwt:Key must be at least 32 characters (current: {jwtKey.Length}).");
}
if (builder.Environment.IsEnvironment("Testing") && string.IsNullOrWhiteSpace(jwtKey))
{
    jwtKey = "TESTING_ONLY_JWT_KEY_32_CHARS_MINIMUM_!!";
    builder.Configuration["Jwt:Key"] = jwtKey;
    builder.Configuration["Jwt:Issuer"] = builder.Configuration["Jwt:Issuer"] ?? "PoseraBackend";
    builder.Configuration["Jwt:Audience"] = builder.Configuration["Jwt:Audience"] ?? "PoseraFrontend";
}

var jwtIssuer = builder.Configuration["Jwt:Issuer"];
var jwtAudience = builder.Configuration["Jwt:Audience"];
if (string.IsNullOrWhiteSpace(jwtIssuer) || string.IsNullOrWhiteSpace(jwtAudience))
{
    startupLogger.LogWarning("JWT Issuer or Audience not configured; using defaults");
}
startupLogger.LogInformation("JWT configured: Issuer={Issuer}, Audience={Audience}", jwtIssuer ?? "default", jwtAudience ?? "default");

if (string.IsNullOrWhiteSpace(jwtKey))
{
    startupLogger.LogError("CRITICAL: Jwt:Key is not configured.");
    throw new InvalidOperationException("Jwt:Key is not configured. Ensure it is set in App Settings or Key Vault (minimum 32 characters).");
}

var jwtKeyBytes = Encoding.UTF8.GetBytes(jwtKey);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = builder.Configuration["Jwt:Issuer"],
        ValidAudience = builder.Configuration["Jwt:Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(jwtKeyBytes),
        ClockSkew = TimeSpan.FromMinutes(1),
    };
});
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();

    // Centralized RBAC policies (claim type: ClaimTypes.Role)
    options.AddPolicy("SuperAdminOnly", policy => policy.RequireRole("superadmin"));
    options.AddPolicy("StoreAdmin", policy => policy.RequireRole("owner", "admin"));
    options.AddPolicy("StoreStaff", policy => policy.RequireRole("owner", "admin", "manager", "cashier", "accounting"));
    options.AddPolicy("StoreOrSuperAdmin", policy => policy.RequireRole("superadmin", "owner", "admin", "manager", "cashier", "accounting"));
    options.AddPolicy("StoreAdminOrSuperAdmin", policy => policy.RequireRole("superadmin", "owner", "admin"));
});

// ==========================================
// HttpClient + Memory Cache (for PSGC proxy)
// ==========================================
builder.Services.AddMemoryCache();
builder.Services.AddHttpClient("PsgcClient", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
    client.DefaultRequestHeaders.Add("Accept", "application/json");
});

// ==========================================
// Login Rate Limiting Service
// ==========================================
builder.Services.AddScoped<ILoginRateLimitService, LoginRateLimitService>();

// ==========================================
// Swagger / OpenAPI
// ==========================================
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "Posera API",
        Version = "v1"
    });
});

var app = builder.Build();

// ========================================
// Optional: Path base when deployed under a subpath (e.g. runasp.net virtual directory)
// ==========================================
var pathBase = builder.Configuration["PathBase"] ?? Environment.GetEnvironmentVariable("ASPNETCORE_PATHBASE");
if (!string.IsNullOrWhiteSpace(pathBase))
{
    app.UsePathBase(pathBase.Trim().TrimEnd('/'));
}

// ==========================================
// Optional: wipe all data except Super Admin (when enabled)
// ==========================================
// Set RunDataCleanupOnStartup to true in appsettings.json, restart the backend once,
// then set it back to false. This removes all companies (e.g. "Posera Demo Store"),
// subscriptions, users (except superadmin@posera.com), and related data.
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var db = services.GetRequiredService<AppDbContext>();

        if (db.Database.IsInMemory())
        {
            // In Testing (InMemory), skip SQL Server-specific DDL.
        }
        else
        {
            // Ensure schema columns that may have been added via code changes are present.
            // These are safe to run on every startup (idempotent IF NOT EXISTS checks).
            await db.Database.ExecuteSqlRawAsync(@"
                IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'ProfileImageUrl')
                    ALTER TABLE dbo.Users ADD ProfileImageUrl NVARCHAR(MAX) NULL;

                IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'GoogleSubject')
                    ALTER TABLE dbo.Users ADD GoogleSubject NVARCHAR(128) NULL;

                IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'GoogleEmail')
                    ALTER TABLE dbo.Users ADD GoogleEmail NVARCHAR(120) NULL;

                IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'GoogleLinkedAt')
                    ALTER TABLE dbo.Users ADD GoogleLinkedAt DATETIME2 NULL;

                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Users_GoogleSubject')
                    CREATE UNIQUE INDEX UX_Users_GoogleSubject ON dbo.Users(GoogleSubject) WHERE GoogleSubject IS NOT NULL;
            ");

            await db.Database.ExecuteSqlRawAsync(@"
                IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = N'Password_Reset_Tokens')
                BEGIN
                    CREATE TABLE dbo.Password_Reset_Tokens (
                        password_reset_token_id INT IDENTITY(1,1) PRIMARY KEY,
                        user_id                 INT NOT NULL,
                        token_hash              NVARCHAR(128) NOT NULL,
                        expires_at              DATETIME2 NOT NULL,
                        used_at                 DATETIME2 NULL,
                        created_at              DATETIME2 NOT NULL CONSTRAINT DF_PwdReset_CreatedAt DEFAULT GETUTCDATE(),
                        requested_ip            NVARCHAR(64) NULL,
                        requested_user_agent    NVARCHAR(255) NULL,
                        CONSTRAINT FK_Password_Reset_Tokens_Users FOREIGN KEY (user_id) REFERENCES dbo.Users(user_id) ON DELETE CASCADE
                    );

                    CREATE UNIQUE INDEX UX_Password_Reset_Tokens_Token_Hash
                        ON dbo.Password_Reset_Tokens(token_hash);

                    CREATE INDEX IX_Password_Reset_Tokens_User_Expiry
                        ON dbo.Password_Reset_Tokens(user_id, expires_at);
                END
            ");

            // Login rate limiting table
            await db.Database.ExecuteSqlRawAsync(@"
                IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = N'Login_Attempts')
                BEGIN
                    CREATE TABLE dbo.Login_Attempts (
                        login_attempt_id        INT IDENTITY(1,1) PRIMARY KEY,
                        email                   NVARCHAR(120) NOT NULL,
                        failed_attempts         INT NOT NULL DEFAULT 0,
                        first_lockout_at        DATETIME2 NULL,
                        hard_locked             BIT NOT NULL DEFAULT 0,
                        unlock_code             NVARCHAR(6) NULL,
                        unlock_code_expires_at  DATETIME2 NULL,
                        unlock_code_attempts    INT NOT NULL DEFAULT 0,
                        last_attempt_at         DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                        created_at              DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                        updated_at              DATETIME2 NOT NULL DEFAULT GETUTCDATE()
                    );

                    CREATE INDEX IX_Login_Attempts_Email ON dbo.Login_Attempts(email);
                END
            ");

            // Accounting data key-value store (Chart of Accounts, Fixed Assets, Journal Entries, Bank Recon)
            await db.Database.ExecuteSqlRawAsync(@"
                IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = N'AccountingRecords')
                BEGIN
                    CREATE TABLE dbo.AccountingRecords (
                        Id         INT IDENTITY(1,1) PRIMARY KEY,
                        CompanyId  INT          NOT NULL,
                        RecordKey  NVARCHAR(100) NOT NULL,
                        Data       NVARCHAR(MAX) NOT NULL CONSTRAINT DF_AcctRec_Data DEFAULT '[]',
                        UpdatedAt  DATETIME2     NOT NULL CONSTRAINT DF_AcctRec_UpdAt DEFAULT GETUTCDATE(),
                        CONSTRAINT UQ_AcctRec_Company_Key UNIQUE (CompanyId, RecordKey)
                    );
                END
            ");
        }

        var runCleanup = builder.Configuration.GetValue<bool>("RunDataCleanupOnStartup");
        if (runCleanup)
        {
            await IT15_Backend.Data.DataCleanup.CleanupExceptSuperAdminAsync(db);
        }

        // REMOVED: ResetLoginAttemptStatesOnStartup - rate limiting removed
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred while running startup schema check / data cleanup.");
    }
}

// ==========================================
// Optional: Seed Super Admin account if it does not exist
// ==========================================
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var db = services.GetRequiredService<AppDbContext>();
        var logger = services.GetRequiredService<ILogger<Program>>();
        const string superAdminEmail = "superadmin@posera.com";
        var existing = await db.Users
            .FirstOrDefaultAsync(u => u.Email == superAdminEmail && u.Role == "superadmin");

        var superAdminPassword = builder.Configuration["Seed:SuperAdminPassword"];
        if (string.IsNullOrWhiteSpace(superAdminPassword))
        {
            logger.LogInformation("Seed:SuperAdminPassword is not configured. Skipping super admin seed/update.");
        }
        else if (existing == null)
        {
            db.Users.Add(new IT15_Backend.Models.User
            {
                FullName = "Super Admin",
                Email = superAdminEmail,
                ContactNumber = "09000000000",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(superAdminPassword),
                Role = "superadmin",
                IsActive = true,
                CompanyId = null,
                CreatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync();
        }
        else
        {
            if (!existing.IsActive)
            {
                existing.IsActive = true;
                await db.SaveChangesAsync();
            }
        }
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred while seeding the Super Admin account.");
    }
}

// ==========================================
// 3. Status Check
// ==========================================
app.MapGet("/", () =>
    $"Status: API is running successfully!\nServer Time: {DateTime.Now}").AllowAnonymous();

// Global exception handling first so any unhandled exception returns 500 JSON instead of resetting the connection
app.UseMiddleware<GlobalExceptionMiddleware>();

// Security headers on every response
app.UseMiddleware<SecurityHeadersMiddleware>();

// CORS before other middleware so preflight and responses include CORS headers
app.UseCors("AllowReactApp");

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "Posera API v1");
});

// Only redirect HTTP→HTTPS in production; in Development allow http://localhost so the frontend can call the API
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseAuthentication();
app.UseAuthorization();

// Enforce trusted per-request user/company context from JWT for downstream controllers.
app.UseMiddleware<JwtContextEnforcementMiddleware>();

// Enforce subscription-based module access for store-scoped APIs.
app.UseMiddleware<SubscriptionModuleAuthorizationMiddleware>();

// Serve built frontend (SPA) from wwwroot so the app can run at the same origin as the API
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapControllers();

// SPA fallback: non-API routes (e.g. /login) serve index.html for client-side routing
app.MapFallbackToFile("index.html");

app.Run();

public partial class Program { }