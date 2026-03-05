using Microsoft.EntityFrameworkCore;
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
// Seed Super Admin user if not present (UPDATED)
// ==========================================
// We wrap this in a try-catch block so the app doesn't crash (500.30)
// if the database connection fails (e.g. Azure Firewall blocks it).
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var db = services.GetRequiredService<AppDbContext>();

        // Use await here since Program.cs supports async
        await IT15_Backend.Data.SuperAdminSeeder.SeedAsync(db);
        await IT15_Backend.Data.AdminAndManagerSeeder.SeedAsync(db);
    }
    catch (Exception ex)
    {
        // This logs the error to the console/file instead of crashing the app.
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred while seeding the database.");
    }
}

// ==========================================
// 3. Status Check
// ==========================================
app.MapGet("/", () =>
    $"Status: API is running successfully!\nServer Time: {DateTime.Now}");

// Global exception handling first so any unhandled exception returns 500 JSON instead of resetting the connection
app.UseMiddleware<GlobalExceptionMiddleware>();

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