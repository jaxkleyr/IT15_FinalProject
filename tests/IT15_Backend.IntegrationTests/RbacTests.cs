using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.IdentityModel.Tokens.Jwt;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace IT15_Backend.IntegrationTests;

public class RbacTests : IClassFixture<WebApplicationFactory<Program>>
{
    private const string TestJwtKey = "TESTING_ONLY_JWT_KEY_32_CHARS_MINIMUM_!!";
    private readonly WebApplicationFactory<Program> _factory;

    public RbacTests(WebApplicationFactory<Program> factory)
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
        var client = _factory.WithWebHostBuilder(builder =>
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
        }).CreateClient();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return client;
    }

    [Fact]
    public async Task Companies_Is_SuperAdminOnly()
    {
        var superadminJwt = CreateJwt(userId: 1, role: "superadmin", companyId: null);
        var storeAdminJwt = CreateJwt(userId: 2, role: "owner", companyId: 1);

        var superadmin = CreateClientWithToken(superadminJwt);
        var storeAdmin = CreateClientWithToken(storeAdminJwt);

        var ok = await superadmin.GetAsync("/api/companies");
        var forbidden = await storeAdmin.GetAsync("/api/companies");

        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
    }

    [Fact]
    public async Task Financial_Report_Is_SuperAdminOnly()
    {
        var superadminJwt = CreateJwt(userId: 1, role: "superadmin", companyId: null);
        var storeAdminJwt = CreateJwt(userId: 2, role: "owner", companyId: 1);

        var superadmin = CreateClientWithToken(superadminJwt);
        var storeAdmin = CreateClientWithToken(storeAdminJwt);

        var ok = await superadmin.GetAsync("/api/reports/financial");
        var forbidden = await storeAdmin.GetAsync("/api/reports/financial");

        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
    }

    [Fact]
    public async Task Subscriptions_Are_StoreAdminOrSuperAdmin()
    {
        var managerJwt = CreateJwt(userId: 3, role: "manager", companyId: 1);
        var manager = CreateClientWithToken(managerJwt);

        var resp = await manager.GetAsync("/api/subscriptions/current?companyId=1");
        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
    }

    [Fact]
    public async Task CompanyId_Mismatch_Is_Denied_By_Middleware()
    {
        var storeAdminJwt = CreateJwt(userId: 2, role: "owner", companyId: 1);
        var storeAdmin = CreateClientWithToken(storeAdminJwt);

        var denied = await storeAdmin.GetAsync("/api/products?companyId=2");
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);
    }
}

