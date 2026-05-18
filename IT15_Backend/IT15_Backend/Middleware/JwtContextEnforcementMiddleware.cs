using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace IT15_Backend.Middleware;

/// <summary>
/// Prevents identity spoofing by forcing user/company context to match JWT claims.
/// Many controllers read X-User-Id / X-Company-Id headers; this middleware ensures those values
/// come from the token, not from untrusted client input.
/// </summary>
public class JwtContextEnforcementMiddleware
{
    private readonly RequestDelegate _next;

    public JwtContextEnforcementMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var principal = context.User;
        if (principal?.Identity?.IsAuthenticated != true)
        {
            await _next(context).ConfigureAwait(false);
            return;
        }

        var tokenUserId = TryGetUserId(principal);
        var tokenCompanyId = TryGetCompanyId(principal);

        if (tokenUserId.HasValue &&
            context.Request.Headers.TryGetValue("X-User-Id", out var headerUserIdRaw) &&
            int.TryParse(headerUserIdRaw.ToString(), out var headerUserId) &&
            headerUserId > 0 &&
            headerUserId != tokenUserId.Value)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new { message = "Header user context mismatch." }).ConfigureAwait(false);
            return;
        }

        if (tokenCompanyId.HasValue &&
            context.Request.Headers.TryGetValue("X-Company-Id", out var headerCompanyIdRaw) &&
            int.TryParse(headerCompanyIdRaw.ToString(), out var headerCompanyId) &&
            headerCompanyId > 0 &&
            headerCompanyId != tokenCompanyId.Value)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new { message = "Header company context mismatch." }).ConfigureAwait(false);
            return;
        }

        if (tokenCompanyId.HasValue &&
            context.Request.Query.TryGetValue("companyId", out var queryCompanyIdRaw) &&
            int.TryParse(queryCompanyIdRaw.ToString(), out var queryCompanyId) &&
            queryCompanyId > 0 &&
            queryCompanyId != tokenCompanyId.Value)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new { message = "Company access denied for requested companyId." }).ConfigureAwait(false);
            return;
        }

        if (tokenUserId.HasValue)
            context.Request.Headers["X-User-Id"] = tokenUserId.Value.ToString();

        if (tokenCompanyId.HasValue)
            context.Request.Headers["X-Company-Id"] = tokenCompanyId.Value.ToString();

        await _next(context).ConfigureAwait(false);
    }

    private static int? TryGetUserId(ClaimsPrincipal principal)
    {
        var sub = principal.FindFirstValue(JwtRegisteredClaimNames.Sub)
            ?? principal.FindFirstValue(ClaimTypes.NameIdentifier);

        return int.TryParse(sub, out var userId) && userId > 0 ? userId : null;
    }

    private static int? TryGetCompanyId(ClaimsPrincipal principal)
    {
        var companyClaim = principal.FindFirstValue("companyId");
        return int.TryParse(companyClaim, out var companyId) && companyId > 0 ? companyId : null;
    }
}
