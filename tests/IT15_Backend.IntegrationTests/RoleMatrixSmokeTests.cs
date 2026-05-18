using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.IdentityModel.Tokens.Jwt;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using Xunit;
using IT15_Backend.Data;
using IT15_Backend.Models;

namespace IT15_Backend.IntegrationTests;

public class RoleMatrixSmokeTests : IClassFixture<WebApplicationFactory<Program>>
{
    private const string TestJwtKey = "TESTING_ONLY_JWT_KEY_32_CHARS_MINIMUM_!!";
    private readonly WebApplicationFactory<Program> _factory;

    public RoleMatrixSmokeTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
        });
    }

    private static string CreateJwt(int userId, string role, int? companyId)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new Claim(ClaimTypes.Role, role),
            new Claim("companyId", companyId?.ToString() ?? ""),
        };
        var token = new JwtSecurityToken(
            issuer: "PoseraBackend",
            audience: "PoseraFrontend",
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(30),
            signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private HttpClient CreateClientWithToken(string jwt)
    {
        var f = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureAppConfiguration((_, cfg) =>
            {
                cfg.AddInMemoryCollection(new Dictionary<string, string>
                {
                    ["Jwt:Key"] = TestJwtKey,
                    ["Jwt:Issuer"] = "PoseraBackend",
                    ["Jwt:Audience"] = "PoseraFrontend",
                    ["ConnectionStrings:DefaultConnection"] = "IGNORED_IN_TESTING",
                });
            });
        });

        // Seed minimal data needed for endpoints to return 200 in tests.
        using (var scope = f.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            if (!db.SubscriptionPlans.Any(p => p.IsActive))
            {
                db.SubscriptionPlans.Add(new SubscriptionPlan
                {
                    PlanName = "FREE",
                    Price = 0m,
                    DurationDays = 30,
                    EnabledModules = "products,sales,reports",
                    IsActive = true,
                });
                db.SaveChanges();
            }
        }

        var client = f.CreateClient();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return client;
    }

    private static async Task AssertStatus(HttpClient client, string path, HttpStatusCode expected)
    {
        var resp = await client.GetAsync(path);
        Assert.Equal(expected, resp.StatusCode);
    }

    [Fact]
    public async Task SuperAdmin_Owner_Manager_Cashier_Accounting_Access_Matrix()
    {
        var superadmin = CreateClientWithToken(CreateJwt(1, "superadmin", null));
        var owner = CreateClientWithToken(CreateJwt(2, "owner", 1));
        var manager = CreateClientWithToken(CreateJwt(3, "manager", 1));
        var cashier = CreateClientWithToken(CreateJwt(4, "cashier", 1));
        var accounting = CreateClientWithToken(CreateJwt(5, "accounting", 1));

        // --- Superadmin-only modules ---
        await AssertStatus(superadmin, "/api/companies", HttpStatusCode.OK);
        await AssertStatus(owner, "/api/companies", HttpStatusCode.Forbidden);
        await AssertStatus(manager, "/api/companies", HttpStatusCode.Forbidden);

        await AssertStatus(superadmin, "/api/reports/financial", HttpStatusCode.OK);
        await AssertStatus(owner, "/api/reports/financial", HttpStatusCode.Forbidden);

        // --- Shared store modules (require auth + correct tenant scoping) ---
        await AssertStatus(owner, "/api/products?companyId=1", HttpStatusCode.OK);
        await AssertStatus(manager, "/api/products?companyId=1", HttpStatusCode.OK);
        await AssertStatus(cashier, "/api/products?companyId=1", HttpStatusCode.OK);
        await AssertStatus(accounting, "/api/products?companyId=1", HttpStatusCode.OK);

        // Tenant mismatch should be denied (middleware)
        await AssertStatus(owner, "/api/products?companyId=2", HttpStatusCode.Forbidden);

        // --- Subscriptions should be store-admin or superadmin ---
        await AssertStatus(owner, "/api/subscriptions/current?companyId=1", HttpStatusCode.OK);
        await AssertStatus(manager, "/api/subscriptions/current?companyId=1", HttpStatusCode.Forbidden);
        await AssertStatus(cashier, "/api/subscriptions/current?companyId=1", HttpStatusCode.Forbidden);
        await AssertStatus(accounting, "/api/subscriptions/current?companyId=1", HttpStatusCode.Forbidden);

        // --- Dashboard (platform vs store) ---
        await AssertStatus(superadmin, "/api/dashboard/stats", HttpStatusCode.OK);
        await AssertStatus(owner, "/api/dashboard/stats?companyId=1", HttpStatusCode.OK);
        await AssertStatus(manager, "/api/dashboard/stats?companyId=1", HttpStatusCode.OK);
        await AssertStatus(cashier, "/api/dashboard/stats?companyId=1", HttpStatusCode.OK);
        await AssertStatus(accounting, "/api/dashboard/stats?companyId=1", HttpStatusCode.OK);
        // Owner has companyId in JWT; middleware injects X-Company-Id so company-scoped dashboard is allowed.
        await AssertStatus(owner, "/api/dashboard/stats", HttpStatusCode.OK);

        // --- Purchase orders ---
        await AssertStatus(owner, "/api/purchaseorders?companyId=1", HttpStatusCode.OK);
        await AssertStatus(manager, "/api/purchaseorders?companyId=1", HttpStatusCode.OK);
        await AssertStatus(accounting, "/api/purchaseorders?companyId=1", HttpStatusCode.OK);

        // --- Audit logs should be accessible to authenticated roles (scoped by companyId/userId in controller logic) ---
        await AssertStatus(owner, "/api/auditlogs?companyId=1", HttpStatusCode.OK);
        await AssertStatus(manager, "/api/auditlogs?companyId=1", HttpStatusCode.OK);
        await AssertStatus(cashier, "/api/auditlogs?companyId=1", HttpStatusCode.OK);
        await AssertStatus(accounting, "/api/auditlogs?companyId=1", HttpStatusCode.OK);
    }
}

