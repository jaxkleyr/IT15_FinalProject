using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using IT15_Backend.Data;
using IT15_Backend.Middleware;

var builder = WebApplication.CreateBuilder(args);

// ==========================================
// 1. Add Database Context
// ==========================================
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString));

// ==========================================
// 2. Add CORS (Allows React to connect)
// ==========================================
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp",
        policy =>
        {
            policy.WithOrigins(
                    "http://localhost:3000",              // Local React
                    "http://localhost:5173",             // Vite default
                    "http://localhost:5174",             // Vite (alternate port)
                    "http://localhost:5175",
                    "http://127.0.0.1:3000",
                    "http://127.0.0.1:5173",
                    "http://127.0.0.1:5174",
                    "https://posera.runasp.net",
                    "https://posera-backend.runasp.net",
                    "https://your-react-app.web.app"     // Deployed frontend (add your real URL when you deploy)
                )
                .AllowAnyHeader()
                .AllowAnyMethod();
        });
});

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    });

// ==========================================
// JWT Authentication
// ==========================================
var jwtKey = builder.Configuration["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key is not configured.");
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
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        ClockSkew = TimeSpan.FromMinutes(1),
    };
});
builder.Services.AddAuthorization();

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

// ==========================================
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

        // Ensure schema columns that may have been added via code changes are present.
        // These are safe to run on every startup (idempotent IF NOT EXISTS checks).
        await db.Database.ExecuteSqlRawAsync(@"
            IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'ProfileImageUrl')
                ALTER TABLE dbo.Users ADD ProfileImageUrl NVARCHAR(MAX) NULL;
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

        var runCleanup = builder.Configuration.GetValue<bool>("RunDataCleanupOnStartup");
        if (runCleanup)
        {
            await IT15_Backend.Data.DataCleanup.CleanupExceptSuperAdminAsync(db);
        }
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
        const string superAdminEmail = "superadmin@posera.com";
        var existing = await db.Users
            .FirstOrDefaultAsync(u => u.Email == superAdminEmail && u.Role == "superadmin");

        const string superAdminPassword = "SuperAdmin@POSERA2024!";
        if (existing == null)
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
            // Always sync password and active flag so the known default always works after a deploy
            if (!BCrypt.Net.BCrypt.Verify(superAdminPassword, existing.PasswordHash) || !existing.IsActive)
            {
                existing.PasswordHash = BCrypt.Net.BCrypt.HashPassword(superAdminPassword);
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
    $"Status: API is running successfully!\nServer Time: {DateTime.Now}");

// Global exception handling first so any unhandled exception returns 500 JSON instead of resetting the connection
app.UseMiddleware<GlobalExceptionMiddleware>();

// Security headers on every response
app.UseMiddleware<SecurityHeadersMiddleware>();

// Rate limiting for login attempts
app.UseMiddleware<LoginRateLimitMiddleware>();

// CORS before other middleware so preflight and responses include CORS headers
app.UseCors("AllowReactApp");

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "Posera API v1");
});

// Only redirect HTTP→HTTPS in production; in Development allow http://localhost so the frontend can call the API
if (!app.Environment.IsDevelopment())
    app.UseHttpsRedirection();

app.UseAuthentication();
app.UseAuthorization();

// Enforce subscription-based module access for store-scoped APIs.
app.UseMiddleware<SubscriptionModuleAuthorizationMiddleware>();

// Serve built frontend (SPA) from wwwroot so the app can run at the same origin as the API
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapControllers();

// SPA fallback: non-API routes (e.g. /login) serve index.html for client-side routing
app.MapFallbackToFile("index.html");

app.Run();