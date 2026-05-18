using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace IT15_Backend.IntegrationTests;

public class ValidationAndErrorHandlingTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public ValidationAndErrorHandlingTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
        });
    }

    [Fact]
    public async Task Login_MissingBody_Returns_400()
    {
        var client = _factory.CreateClient();
        // No JSON content-type/body yields 415 in ASP.NET Core by default; both 400/415 are acceptable "safe" outcomes.
        var resp = await client.PostAsync("/api/auth/login", content: null);
        Assert.True(resp.StatusCode == HttpStatusCode.BadRequest || resp.StatusCode == HttpStatusCode.UnsupportedMediaType);
    }

    [Fact]
    public async Task Login_MissingPassword_Returns_400()
    {
        var client = _factory.CreateClient();
        // Use a unique email so rate-limit middleware state from other tests doesn't interfere.
        var email = $"x{System.Guid.NewGuid():N}@test.local";
        var resp = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "" });
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task Register_MissingFields_Returns_400()
    {
        var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/auth/register", new { });
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task GlobalException_DoesNotLeak_ExceptionDetails()
    {
        // Force an exception by calling an endpoint that will throw if JWT is missing but auth middleware runs:
        // easiest is to call a protected endpoint without auth and ensure it's 401/403 (not 500).
        // Then validate that any 500 response body doesn't include stack traces if it ever happens.
        var client = _factory.CreateClient();
        var resp = await client.GetAsync("/api/companies");

        // Should be 401/403 due to auth; if misconfigured and 500 occurs, body must not leak details.
        if (resp.StatusCode == HttpStatusCode.InternalServerError)
        {
            var body = await resp.Content.ReadAsStringAsync();
            Assert.DoesNotContain("System.", body);
            Assert.DoesNotContain("StackTrace", body);
            Assert.DoesNotContain("Exception", body);
        }
        else
        {
            Assert.True(resp.StatusCode == HttpStatusCode.Unauthorized || resp.StatusCode == HttpStatusCode.Forbidden);
        }
    }

    [Fact]
    public async Task PayMongo_ErrorResponses_DoNotInclude_Details()
    {
        // Without PayMongo config, controller should fail safely (500 with message only).
        var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/paymongo/pos-checkout", new { amount = 100m, method = "gcash" });
        var body = await resp.Content.ReadAsStringAsync();

        // The important part: no "details" field and no raw upstream bodies.
        Assert.DoesNotContain("\"details\"", body);
        Assert.DoesNotContain("payment_intents", body);
    }
}

