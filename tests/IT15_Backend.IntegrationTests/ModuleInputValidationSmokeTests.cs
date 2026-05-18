using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Threading.Tasks;
using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace IT15_Backend.IntegrationTests;

public class ModuleInputValidationSmokeTests : IClassFixture<WebApplicationFactory<Program>>
{
    private const string TestJwtKey = "TESTING_ONLY_JWT_KEY_32_CHARS_MINIMUM_!!";
    private readonly WebApplicationFactory<Program> _factory;

    public ModuleInputValidationSmokeTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(b => b.UseEnvironment("Testing"));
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
        var token = new JwtSecurityToken("PoseraBackend", "PoseraFrontend", claims, expires: DateTime.UtcNow.AddMinutes(30), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private (HttpClient client, WebApplicationFactory<Program> f) CreateClient(string jwt)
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

        var client = f.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return (client, f);
    }

    private static void SeedMinimalStoreData(IServiceProvider sp, int companyId)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        if (!db.Companies.Any(c => c.CompanyId == companyId))
        {
            db.Companies.Add(new Company
            {
                CompanyId = companyId,
                CompanyName = "Test Store",
                Address = "Test Address",
                ContactEmail = "store@test.local",
                ContactNumber = "09000000000",
                Status = "active",
                CreatedAt = DateTime.UtcNow,
            });
        }
        if (!db.Users.Any(u => u.CompanyId == companyId))
        {
            db.Users.Add(new User
            {
                CompanyId = companyId,
                FullName = "Owner",
                Email = "owner@test.local",
                ContactNumber = "09000000000",
                PasswordHash = "bcrypt-placeholder",
                Role = "owner",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            });
        }
        if (!db.SubscriptionPlans.Any())
        {
            db.SubscriptionPlans.Add(new SubscriptionPlan
            {
                PlanName = "FREE",
                Price = 0m,
                DurationDays = 30,
                EnabledModules = "products,sales,reports",
                IsActive = true,
            });
        }
        if (!db.Categories.Any(c => c.CompanyId == companyId))
        {
            db.Categories.Add(new Category { CompanyId = companyId, CategoryName = "Cat", Description = "", Status = "active", CreatedAt = DateTime.UtcNow });
        }
        if (!db.Brands.Any(b => b.CompanyId == companyId))
        {
            db.Brands.Add(new Brand { CompanyId = companyId, BrandName = "Brand", Status = "active", CreatedAt = DateTime.UtcNow });
        }
        if (!db.Suppliers.Any(s => s.CompanyId == companyId))
        {
            db.Suppliers.Add(new Supplier { CompanyId = companyId, SupplierName = "Supplier", ContactPerson = "X", ContactNumber = "09000000000", Email = "sup@test.local", Address = "Addr", Status = "active", CreatedAt = DateTime.UtcNow });
        }
        // Persist prerequisites (Category/Brand/Supplier) before using their IDs.
        db.SaveChanges();

        if (!db.Products.Any(p => p.CompanyId == companyId))
        {
            var catId = db.Categories.Where(c => c.CompanyId == companyId).Select(c => c.CategoryId).First();
            var brandId = db.Brands.Where(b => b.CompanyId == companyId).Select(b => b.BrandId).First();
            db.Products.Add(new Product
            {
                CompanyId = companyId,
                ProductName = "Product",
                CategoryId = catId,
                BrandId = brandId,
                CostPrice = 10m,
                SellingPrice = 20m,
                CurrentStock = 0,
                MinLevel = 0,
                Status = "active",
            });
            db.SaveChanges();
        }
    }

    [Fact]
    public async Task Products_Create_InvalidInputs_Return_400_Not_500()
    {
        var (client, f) = CreateClient(CreateJwt(2, "owner", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);

        // Missing body handled by controller: 400
        var missingBody = await client.PostAsync("/api/products", null);
        Assert.True(missingBody.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.UnsupportedMediaType);

        // Missing company context only applies when JWT has no company (e.g. superadmin).
        var (superClient, superF) = CreateClient(CreateJwt(99, "superadmin", null));
        using (var superScope = superF.Services.CreateScope())
        {
            SeedMinimalStoreData(superScope.ServiceProvider, 1);
        }
        var noCompany = await superClient.PostAsJsonAsync("/api/products", new { companyId = 0, productName = "X" });
        Assert.Equal(HttpStatusCode.BadRequest, noCompany.StatusCode);
    }

    [Fact]
    public async Task PurchaseOrders_Create_InvalidInputs_Return_400_Not_500()
    {
        var (client, f) = CreateClient(CreateJwt(2, "owner", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);

        // Missing supplier: 400
        var resp = await client.PostAsJsonAsync("/api/purchaseorders", new { companyId = 1, items = new[] { new { product = "Product", quantity = 1 } } });
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);

        // Missing items: 400
        var resp2 = await client.PostAsJsonAsync("/api/purchaseorders", new { companyId = 1, supplierName = "Supplier", items = new object[] { } });
        Assert.Equal(HttpStatusCode.BadRequest, resp2.StatusCode);
    }

    [Fact]
    public async Task AccountingData_InvalidKey_Returns_400()
    {
        var (client, f) = CreateClient(CreateJwt(5, "accounting", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);

        var resp = await client.PutAsJsonAsync("/api/accounting-data/0/coa", new { data = "[]" });
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task Manager_Expenses_InvalidInputs_Return_400_Not_500()
    {
        // Manager role with company context
        var (client, f) = CreateClient(CreateJwt(3, "manager", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);

        // Missing body: safe 400/415
        var missingBody = await client.PostAsync("/api/manager/expenses", null);
        Assert.True(missingBody.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.UnsupportedMediaType);

        // Invalid amount: should be 400 (business validation)
        var bad = await client.PostAsJsonAsync("/api/manager/expenses", new { category = "Ops", description = "x", amount = -1 });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
    }

    [Fact]
    public async Task Manager_PettyCash_InvalidInputs_Return_400_Not_500()
    {
        var (client, f) = CreateClient(CreateJwt(5, "accounting", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);

        var missingBody = await client.PostAsync("/api/manager/petty-cash", null);
        Assert.True(missingBody.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.UnsupportedMediaType);

        var bad = await client.PostAsJsonAsync("/api/manager/petty-cash", new { type = "OUT", amount = -5, description = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
    }

    [Fact]
    public async Task Manager_RequestWorkflows_InvalidInputs_Return_400_Not_500()
    {
        var (client, f) = CreateClient(CreateJwt(3, "manager", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);

        var invBad = await client.PostAsJsonAsync("/api/manager/inventory/adjustments", new { productId = 0, quantityChange = 0 });
        Assert.Equal(HttpStatusCode.BadRequest, invBad.StatusCode);

        var priceBad = await client.PostAsJsonAsync("/api/manager/price-requests", new { product_name = "", current_price = -1, requested_price = 0, reason = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, priceBad.StatusCode);

        var discountBad = await client.PostAsJsonAsync("/api/manager/discount-requests", new { product_name = "", current_price = -1, requested_price = 0, reason = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, discountBad.StatusCode);

        var supplierBad = await client.PostAsJsonAsync("/api/manager/supplier-requests", new { supplier_name = "", contact_info = "a", reason = "b" });
        Assert.Equal(HttpStatusCode.BadRequest, supplierBad.StatusCode);

        var refundBad = await client.PostAsJsonAsync("/api/manager/refund-void-requests", new { sale_id = 0, amount = -1, reason = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, refundBad.StatusCode);
    }

    [Fact]
    public async Task Manager_RequestApprovalEndpoints_CrossCompany_Return_404()
    {
        var (client, f) = CreateClient(CreateJwt(3, "manager", 1));
        using var scope = f.Services.CreateScope();
        SeedMinimalStoreData(scope.ServiceProvider, 1);
        SeedMinimalStoreData(scope.ServiceProvider, 2);

        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var reqByCompany2 = db.Users.Where(u => u.CompanyId == 2).Select(u => u.UserId).First();

        var otherCompanyPriceReq = new PermissionRequest
        {
            CompanyId = 2,
            RequestedBy = reqByCompany2,
            RequestType = "price_change",
            Status = "pending",
            Notes = "{\"productName\":\"X\",\"requestedPrice\":10}",
            CreatedAt = DateTime.UtcNow,
        };
        var otherCompanyDiscountReq = new PermissionRequest
        {
            CompanyId = 2,
            RequestedBy = reqByCompany2,
            RequestType = "discount_request",
            Status = "pending",
            Notes = "{\"productName\":\"X\",\"requestedPrice\":8}",
            CreatedAt = DateTime.UtcNow,
        };
        db.PermissionRequests.Add(otherCompanyPriceReq);
        db.PermissionRequests.Add(otherCompanyDiscountReq);
        db.SaveChanges();

        var pApprove = await client.PatchAsync($"/api/manager/price-requests/{otherCompanyPriceReq.RequestId}/approve", null);
        Assert.Equal(HttpStatusCode.NotFound, pApprove.StatusCode);

        var pReject = await client.PatchAsync($"/api/manager/price-requests/{otherCompanyPriceReq.RequestId}/reject", null);
        Assert.Equal(HttpStatusCode.NotFound, pReject.StatusCode);

        var dApprove = await client.PatchAsync($"/api/manager/discount-requests/{otherCompanyDiscountReq.RequestId}/approve", null);
        Assert.Equal(HttpStatusCode.NotFound, dApprove.StatusCode);

        var dReject = await client.PatchAsync($"/api/manager/discount-requests/{otherCompanyDiscountReq.RequestId}/reject", null);
        Assert.Equal(HttpStatusCode.NotFound, dReject.StatusCode);
    }
}

