using System.Collections.Concurrent;
using System.Net;
using System.Text.Json;

namespace IT15_Backend.Middleware;

/// <summary>
/// Server-side rate limiting for authentication endpoints.
/// Blocks IP+email combinations after MaxAttempts failed logins within the window.
/// </summary>
public class LoginRateLimitMiddleware
{
    private readonly RequestDelegate _next;
    private static readonly ConcurrentDictionary<string, RateLimitEntry> _attempts = new();
    private const int MaxAttempts = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan WindowDuration = TimeSpan.FromMinutes(10);

    public LoginRateLimitMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        var path = context.Request.Path.Value?.ToLowerInvariant() ?? "";
        if (path != "/api/auth/login" || context.Request.Method != "POST")
        {
            await _next(context);
            return;
        }

        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var key = $"login:{ip}";

        if (_attempts.TryGetValue(key, out var entry))
        {
            // Clean up expired entries
            if (entry.LockedUntil.HasValue && DateTime.UtcNow >= entry.LockedUntil.Value)
            {
                _attempts.TryRemove(key, out _);
            }
            else if (entry.LockedUntil.HasValue)
            {
                var remaining = (int)(entry.LockedUntil.Value - DateTime.UtcNow).TotalSeconds;
                context.Response.StatusCode = (int)HttpStatusCode.TooManyRequests;
                context.Response.ContentType = "application/json";
                context.Response.Headers["Retry-After"] = remaining.ToString();
                await context.Response.WriteAsync(JsonSerializer.Serialize(new
                {
                    message = $"Too many login attempts. Please try again in {remaining} seconds.",
                }));
                return;
            }
            else if (DateTime.UtcNow - entry.FirstAttempt > WindowDuration)
            {
                _attempts.TryRemove(key, out _);
            }
        }

        // Capture the response to check if login failed
        var originalBody = context.Response.Body;
        using var memoryStream = new MemoryStream();
        context.Response.Body = memoryStream;

        await _next(context);

        memoryStream.Seek(0, SeekOrigin.Begin);
        await memoryStream.CopyToAsync(originalBody);
        context.Response.Body = originalBody;

        // Track failed attempts (401 responses)
        if (context.Response.StatusCode == 401)
        {
            var current = _attempts.GetOrAdd(key, _ => new RateLimitEntry { FirstAttempt = DateTime.UtcNow });
            current.Count++;
            if (current.Count >= MaxAttempts)
            {
                current.LockedUntil = DateTime.UtcNow.Add(LockoutDuration);
            }
        }
        else if (context.Response.StatusCode == 200)
        {
            _attempts.TryRemove(key, out _);
        }
    }

    private class RateLimitEntry
    {
        public DateTime FirstAttempt { get; set; }
        public int Count { get; set; }
        public DateTime? LockedUntil { get; set; }
    }
}
