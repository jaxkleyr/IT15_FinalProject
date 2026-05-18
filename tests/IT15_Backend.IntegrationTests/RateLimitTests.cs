using System;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Xunit;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;
using IT15_Backend.Data;
using IT15_Backend.Models;

namespace IT15_Backend.IntegrationTests
{
    public class RateLimitTests : IClassFixture<WebApplicationFactory<Program>>
    {
        private readonly WebApplicationFactory<Program> _factory;

        public RateLimitTests(WebApplicationFactory<Program> factory)
        {
            _factory = factory.WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
            });
        }

        [Fact]
        public async Task RepeatedRequests_To_Login_Should_Trigger_429()
        {
            var client = _factory.CreateClient();
            bool saw429 = false;

            // Unique email so other tests do not share lockout state (POST /api/auth/login skips generic RL).
            var email = $"rate-{Guid.NewGuid():N}@test.com";
            for (int i = 0; i < 8; i++)
            {
                var resp = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "wrong-password", captchaToken = "" });
                if (resp.StatusCode == HttpStatusCode.TooManyRequests)
                {
                    saw429 = true;
                    break;
                }
            }

            Assert.True(saw429, "Expected 429 after progressive login lockout (5 failed attempts in window).");
        }

        [Fact]
        public async Task Login_LockoutPolicy_Should_Enforce_TwoStageLock_And_ResetOnSuccess()
        {
            var client = _factory.CreateClient();
            var email = $"lock-{Guid.NewGuid():N}@test.com";
            const string correctPassword = "ValidPass#12345";

            await SeedActiveUserAsync(email, correctPassword);

            // Stage 1: 5 consecutive failures should trigger timed lockout (429).
            HttpStatusCode lastStatus = HttpStatusCode.OK;
            for (int i = 0; i < 5; i++)
            {
                var resp = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "wrong-password", captchaToken = "" });
                lastStatus = resp.StatusCode;
            }
            Assert.Equal(HttpStatusCode.TooManyRequests, lastStatus);

            // Correct credentials should still pass and reset counters.
            var okLogin = await client.PostAsJsonAsync("/api/auth/login", new { email, password = correctPassword, captchaToken = "" });
            Assert.Equal(HttpStatusCode.OK, okLogin.StatusCode);

            var stateAfterSuccess = await GetAttemptStateAsync(email);
            Assert.NotNull(stateAfterSuccess);
            Assert.Equal(0, stateAfterSuccess!.FailedAttempts);
            Assert.False(stateAfterSuccess.HardLocked);
            Assert.Null(stateAfterSuccess.FirstLockoutAt);

            // Rebuild first stage again: 5 failures -> 429.
            for (int i = 0; i < 5; i++)
            {
                var resp = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "wrong-password", captchaToken = "" });
                lastStatus = resp.StatusCode;
            }
            Assert.Equal(HttpStatusCode.TooManyRequests, lastStatus);

            // Simulate timed lock expiry (instead of waiting 1 minute) so next failures can accumulate.
            await ExpireTimedLockAsync(email);

            // Stage 2: another 5 failures should hard-lock the account (423).
            for (int i = 0; i < 5; i++)
            {
                var resp = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "wrong-password", captchaToken = "" });
                lastStatus = resp.StatusCode;
            }
            Assert.Equal(HttpStatusCode.Locked, lastStatus);

            var finalState = await GetAttemptStateAsync(email);
            Assert.NotNull(finalState);
            Assert.True(finalState!.HardLocked);
            Assert.True(finalState.FailedAttempts >= 10);
        }

        private async Task SeedActiveUserAsync(string email, string password)
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            db.Users.Add(new User
            {
                FullName = "Rate Limit User",
                Email = email,
                ContactNumber = "09123456789",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
                Role = "owner",
                IsActive = true,
                CompanyId = null,
                CreatedAt = DateTime.UtcNow,
            });

            await db.SaveChangesAsync();
        }

        private async Task ExpireTimedLockAsync(string email)
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var normalized = email.Trim().ToLowerInvariant();
            var state = await db.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email == normalized);
            Assert.NotNull(state);

            state!.FirstLockoutAt = DateTime.UtcNow.AddSeconds(-61); // Expire the 60-second lockout
            state.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
        }

        private async Task<LoginAttempt?> GetAttemptStateAsync(string email)
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var normalized = email.Trim().ToLowerInvariant();
            return await db.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email == normalized);
        }
    }
}
