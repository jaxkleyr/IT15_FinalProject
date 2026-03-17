using System.Security.Claims;
using IT15_Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Middleware;

/// <summary>
/// Enforces subscription-based module access. For each incoming request, the middleware:
/// 1) Resolves the current company (store) from query/header if present.
/// 2) Loads the latest active/trial subscription and its plan.EnabledModules.
/// 3) Maps the request path to a logical module key.
/// 4) If that module is not enabled for the company's plan, returns 403 Forbidden.
///    Otherwise, the request continues to the controller.
/// </summary>
public class SubscriptionModuleAuthorizationMiddleware
{
    private readonly RequestDelegate _next;

    public SubscriptionModuleAuthorizationMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, AppDbContext db)
    {
        var path = context.Request.Path.Value ?? string.Empty;

        // Only gate store-scoped application modules; allow auth, subscription, and admin infrastructure through.
        if (!ShouldCheckPath(path))
        {
            await _next(context);
            return;
        }

        int? companyId = ResolveCompanyId(context);
        if (!companyId.HasValue)
        {
            // No company context: let request through (e.g. super admin global modules)
            await _next(context);
            return;
        }

        var enabledModules = await GetCurrentPlanModulesAsync(db, companyId.Value, context.RequestAborted);
        if (enabledModules == null || enabledModules.Length == 0)
        {
            // No subscription/plan found, or plan has no EnabledModules — treat as no module restrictions (allow all)
            await _next(context);
            return;
        }

        var moduleKey = MapPathToModuleKey(path);
        if (moduleKey == null)
        {
            // Endpoint is not mapped to a module; do not block.
            await _next(context);
            return;
        }

        if (!enabledModules.Contains(moduleKey))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new
            {
                message = "Your current subscription does not include access to this module.",
                module = moduleKey,
            });
            return;
        }

        await _next(context);
    }

    private static bool ShouldCheckPath(string path)
    {
        path = path.ToLowerInvariant();
        if (path.StartsWith("/api/auth") ||
            path.StartsWith("/api/subscriptions") ||
            path.StartsWith("/api/subscriptionplans") ||
            path.StartsWith("/api/companies") ||
            path.StartsWith("/api/dashboard"))
        {
            return false;
        }

        // Accounting data store is not gated by subscription module
        if (path.StartsWith("/api/accounting-data"))
            return false;

        // Own-profile endpoint (GET/PUT /api/users/{id}) must always be accessible
        // regardless of subscription — every user must be able to view/update their profile.
        if (System.Text.RegularExpressions.Regex.IsMatch(path, @"^/api/users/\d+"))
            return false;

        // Gate store-facing modules that depend on subscription:
        if (path.StartsWith("/api/products") ||
            path.StartsWith("/api/categories") ||
            path.StartsWith("/api/brands") ||
            path.StartsWith("/api/suppliers") ||
            path.StartsWith("/api/purchaseorders") ||
            path.StartsWith("/api/sales") ||
            path.StartsWith("/api/cashsessions") ||
            path.StartsWith("/api/reports") ||
            path.StartsWith("/api/auditlogs") ||
            path.StartsWith("/api/users") ||
            path.StartsWith("/api/manager") ||
            path.StartsWith("/api/permissionrequests"))
        {
            return true;
        }

        return false;
    }

    private static int? ResolveCompanyId(HttpContext context)
    {
        // Prefer explicit query or header (used throughout the app)
        if (context.Request.Query.TryGetValue("companyId", out var qv) &&
            int.TryParse(qv.ToString(), out var qCid) &&
            qCid > 0)
        {
            return qCid;
        }

        if (context.Request.Headers.TryGetValue("X-Company-Id", out var hv) &&
            int.TryParse(hv.ToString(), out var hCid) &&
            hCid > 0)
        {
            return hCid;
        }

        // Fallback: if JWT user has a CompanyId claim
        var claim = context.User?.FindFirst("companyId") ?? context.User?.FindFirst(ClaimTypes.GroupSid);
        if (claim != null && int.TryParse(claim.Value, out var cId) && cId > 0)
            return cId;

        return null;
    }

    private static async Task<string[]?> GetCurrentPlanModulesAsync(AppDbContext db, int companyId, CancellationToken cancellationToken)
    {
        var sub = await db.Subscriptions
            .AsNoTracking()
            .Include(s => s.Plan)
            .Where(s => s.CompanyId == companyId && (s.Status == "active" || s.Status == "trialing"))
            .OrderByDescending(s => s.EndDate)
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        if (sub == null || sub.Plan == null)
            return null;

        var enabled = (sub.Plan.EnabledModules ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .ToArray();

        return enabled;
    }

    private static string? MapPathToModuleKey(string path)
    {
        path = path.ToLowerInvariant();

        if (path.StartsWith("/api/users") ||
            path.StartsWith("/api/permissionrequests") ||
            path.StartsWith("/api/manager") ||
            path.StartsWith("/api/cashsessions"))
        {
            return "user_mgmt";
        }

        if (path.StartsWith("/api/categories") ||
            path.StartsWith("/api/brands") ||
            path.StartsWith("/api/suppliers") ||
            path.StartsWith("/api/companies"))
        {
            return "store_mgmt";
        }

        if (path.StartsWith("/api/products") ||
            path.StartsWith("/api/inventory"))
        {
          return "inventory";
        }

        if (path.StartsWith("/api/sales") ||
            path.StartsWith("/api/cashsessions"))
        {
            return "sales";
        }

        if (path.StartsWith("/api/purchaseorders"))
        {
            return "purchases";
        }

        if (path.StartsWith("/api/reports") ||
            path.StartsWith("/api/dashboard"))
        {
            return "reports";
        }

        if (path.StartsWith("/api/auditlogs"))
        {
            return "audit";
        }

        return null;
    }
}

