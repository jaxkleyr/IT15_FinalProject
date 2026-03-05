using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Http;

namespace IT15_Backend.Middleware;

/// <summary>
/// Catches any unhandled exception and returns 500 JSON so the connection is closed gracefully
/// instead of resetting (ERR_CONNECTION_RESET).
/// </summary>
public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception for {Path}", context.Request.Path);
            context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
            context.Response.ContentType = "application/json";
            var body = JsonSerializer.Serialize(new
            {
                message = "An error occurred. Please try again later.",
                detail = ex.Message,
                inner = ex.InnerException?.Message,
                path = context.Request.Path.Value,
            });
            await context.Response.WriteAsync(body).ConfigureAwait(false);
        }
    }
}
