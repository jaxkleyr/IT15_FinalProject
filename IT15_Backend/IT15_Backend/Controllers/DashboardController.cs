using IT15_Backend.Data;
using IT15_Backend.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/dashboard")]
public class DashboardController : ControllerBase
{
    private readonly AppDbContext _db;

    public DashboardController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Platform-wide stats for Super Admin, or store-scoped when companyId is provided (Owner/Store Admin).</summary>
    [HttpGet("stats")]
    [ProducesResponseType(typeof(DashboardStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardStatsDto>> GetStats(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        // Resolve companyId: prefer query param, fall back to X-Company-Id header (set from JWT by middleware)
        var effectiveCompanyId = companyId;
        if (!effectiveCompanyId.HasValue || effectiveCompanyId.Value <= 0)
        {
            if (Request.Headers.TryGetValue("X-Company-Id", out var headerCompanyId) &&
                int.TryParse(headerCompanyId.ToString(), out var hcid) && hcid > 0)
            {
                effectiveCompanyId = hcid;
            }
        }

        // Non-superadmin users MUST have a company context; block platform-wide access
        var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "";
        if (!effectiveCompanyId.HasValue && !userRole.Equals("superadmin", StringComparison.OrdinalIgnoreCase))
        {
            return Forbid();
        }
        // When from/to are provided, scope revenue to that range; otherwise default to current month.
        var rangeEnd = to.HasValue ? DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc) : now;
        var monthStart = from.HasValue
            ? DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc)
            : new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        // Compute a "previous period" of the same duration for deltas
        var rangeDuration = rangeEnd - monthStart;
        var lastMonthStart = monthStart - rangeDuration;
        // Use DateOnly comparisons for Subscription.StartDate/EndDate — EF Core translates DateOnly
        // directly to SQL `date` column comparisons, avoiding any translation issues.
        var monthStartDate = DateOnly.FromDateTime(monthStart);
        var lastMonthStartDate = DateOnly.FromDateTime(lastMonthStart);

        if (effectiveCompanyId.HasValue && effectiveCompanyId.Value > 0)
        {
            var cid = effectiveCompanyId.Value;

            // Store-scoped revenue = POS sales ONLY (subscription cost is an expense, not income)
            var salesRevenue = await _db.Sales
                .Where(s => s.CompanyId == cid && s.SaleDate >= monthStart && s.SaleDate < rangeEnd && s.Status == "completed")
                .SumAsync(s => s.TotalAmount, cancellationToken)
                .ConfigureAwait(false);

            var monthlyRevenue = salesRevenue;

            var activeSubs = await _db.Subscriptions
                .CountAsync(s => s.CompanyId == cid && (s.Status == "active" || s.Status == "trialing"), cancellationToken)
                .ConfigureAwait(false);

            // Delta: new active subscriptions started this month
            var newSubsThisMonth = await _db.Subscriptions
                .CountAsync(s => s.CompanyId == cid && (s.Status == "active" || s.Status == "trialing") && s.StartDate >= monthStartDate, cancellationToken)
                .ConfigureAwait(false);

            // Last period sales revenue for delta comparison
            var lastMonthSales = await _db.Sales
                .Where(s => s.CompanyId == cid && s.SaleDate >= lastMonthStart && s.SaleDate < monthStart && s.Status == "completed")
                .SumAsync(s => s.TotalAmount, cancellationToken)
                .ConfigureAwait(false);

            // Low stock: active products at or below minimum level
            var lowStockCount = await _db.Products
                .CountAsync(p => p.CompanyId == cid && p.Status == "active" && p.CurrentStock <= p.MinLevel, cancellationToken)
                .ConfigureAwait(false);

            // Near expiry: active products expiring within the next 30 days
            var today = DateOnly.FromDateTime(now);
            var in30Days = today.AddDays(30);
            var nearExpiryCount = await _db.Products
                .CountAsync(p => p.CompanyId == cid && p.Status == "active" && p.ExpiryDate != null && p.ExpiryDate.Value >= today && p.ExpiryDate.Value <= in30Days, cancellationToken)
                .ConfigureAwait(false);

            // Pending permission/approval requests for this store
            var pendingRequestsCount = await _db.PermissionRequests
                .CountAsync(pr => pr.CompanyId == cid && pr.Status == "pending", cancellationToken)
                .ConfigureAwait(false);

            // Today's completed sales (UTC)
            var todayStart = new DateTime(now.Year, now.Month, now.Day, 0, 0, 0, DateTimeKind.Utc);
            var todaysSales = await _db.Sales
                .Where(s => s.CompanyId == cid && s.SaleDate >= todayStart && s.Status == "completed")
                .SumAsync(s => s.TotalAmount, cancellationToken)
                .ConfigureAwait(false);

            return Ok(new DashboardStatsDto
            {
                TotalStores = 1,
                ActiveSubscriptions = activeSubs,
                MonthlyRevenue = monthlyRevenue,
                SystemAlertsCount = lowStockCount + nearExpiryCount,
                TotalStoresDelta = 0,
                ActiveSubscriptionsDelta = newSubsThisMonth,
                MonthlyRevenueDelta = monthlyRevenue - lastMonthSales,
                LowStockCount = lowStockCount,
                NearExpiryCount = nearExpiryCount,
                PendingRequestsCount = pendingRequestsCount,
                TodaysSalesAmount = todaysSales,
            });
        }

        // ── Platform-wide (Super Admin) ──────────────────────────────────────────
        var totalStores = await _db.Companies.CountAsync(cancellationToken).ConfigureAwait(false);
        var activeSubscriptions = await _db.Subscriptions.CountAsync(s => s.Status == "active", cancellationToken).ConfigureAwait(false);

        var platformSalesRevenue = await _db.Sales
            .Where(s => s.SaleDate >= monthStart && s.SaleDate < rangeEnd && s.Status == "completed")
            .SumAsync(s => s.TotalAmount, cancellationToken)
            .ConfigureAwait(false);

        // All active subscriptions' plan prices = monthly recurring revenue
        var platformSubscriptionRevenue = await _db.Subscriptions
            .AsNoTracking()
            .Where(s => s.Status == "active")
            .Join(_db.SubscriptionPlans.AsNoTracking(), s => s.PlanId, p => p.PlanId, (s, p) => p.Price)
            .SumAsync(cancellationToken)
            .ConfigureAwait(false);

        var platformMonthlyRevenue = platformSalesRevenue + platformSubscriptionRevenue;

        // Deltas vs last month
        var newStoresThisMonth = await _db.Companies
            .CountAsync(c => c.CreatedAt >= monthStart, cancellationToken)
            .ConfigureAwait(false);

        var newSubsThisMonthPlatform = await _db.Subscriptions
            .CountAsync(s => s.Status == "active" && s.StartDate >= monthStartDate, cancellationToken)
            .ConfigureAwait(false);

        var lastMonthPlatformSales = await _db.Sales
            .Where(s => s.SaleDate >= lastMonthStart && s.SaleDate < monthStart && s.Status == "completed")
            .SumAsync(s => s.TotalAmount, cancellationToken)
            .ConfigureAwait(false);
        var lastMonthPlatformSubRevenue = await _db.Subscriptions
            .AsNoTracking()
            .Where(s => s.StartDate < monthStartDate && s.EndDate >= lastMonthStartDate)
            .Join(_db.SubscriptionPlans.AsNoTracking(), s => s.PlanId, p => p.PlanId, (s, p) => p.Price)
            .SumAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(new DashboardStatsDto
        {
            TotalStores = totalStores,
            ActiveSubscriptions = activeSubscriptions,
            MonthlyRevenue = platformMonthlyRevenue,
            SystemAlertsCount = 0,
            TotalStoresDelta = newStoresThisMonth,
            ActiveSubscriptionsDelta = newSubsThisMonthPlatform,
            MonthlyRevenueDelta = platformMonthlyRevenue - (lastMonthPlatformSales + lastMonthPlatformSubRevenue),
        });
    }

    /// <summary>Platform-wide charts for Super Admin, or store-scoped revenue/activity when companyId is provided.</summary>
    [HttpGet("charts")]
    [ProducesResponseType(typeof(DashboardChartsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardChartsDto>> GetCharts(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] string period = "monthly",
        [FromQuery] int? companyId = null,
        CancellationToken cancellationToken = default)
    {
        var end = to ?? DateTime.UtcNow;
        var start = from ?? end.AddMonths(-6);

        // Resolve companyId: prefer query param, fall back to X-Company-Id header (set from JWT by middleware)
        var effectiveCompanyId = companyId;
        if (!effectiveCompanyId.HasValue || effectiveCompanyId.Value <= 0)
        {
            if (Request.Headers.TryGetValue("X-Company-Id", out var headerCompanyId) &&
                int.TryParse(headerCompanyId.ToString(), out var hcid) && hcid > 0)
            {
                effectiveCompanyId = hcid;
            }
        }

        // Non-superadmin users MUST have a company context; block platform-wide access
        var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "";
        if (!effectiveCompanyId.HasValue && !userRole.Equals("superadmin", StringComparison.OrdinalIgnoreCase))
        {
            return Forbid();
        }

        var cid = effectiveCompanyId.HasValue && effectiveCompanyId.Value > 0 ? effectiveCompanyId : null;

        var labels = new List<string>();
        var revenueSeries = new List<decimal>();
        var signupSeries = new List<int>();

        if (period.Equals("daily", StringComparison.OrdinalIgnoreCase))
        {
            for (var d = start.Date; d <= end.Date; d = d.AddDays(1))
            {
                labels.Add(d.ToString("ddd"));
                var dayStart = d;
                var dayEnd = d.AddDays(1);
                var dayStartDate = DateOnly.FromDateTime(dayStart);
                var dayEndDate = DateOnly.FromDateTime(dayEnd);
                var salesQuery = _db.Sales.Where(s => s.SaleDate >= dayStart && s.SaleDate < dayEnd && s.Status == "completed");
                if (cid.HasValue) salesQuery = salesQuery.Where(s => s.CompanyId == cid.Value);
                var salesRev = await salesQuery.SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);
                // Only include subscription revenue for platform-wide (superadmin) view
                decimal subRev = 0;
                if (!cid.HasValue)
                {
                    var subQuery = _db.Subscriptions.AsNoTracking()
                        .Where(s => s.Status == "active" && s.StartDate >= dayStartDate && s.StartDate < dayEndDate);
                    subRev = await subQuery
                        .Join(_db.SubscriptionPlans.AsNoTracking(), s => s.PlanId, p => p.PlanId, (s, p) => p.Price)
                        .SumAsync(cancellationToken)
                        .ConfigureAwait(false);
                }
                revenueSeries.Add(salesRev + subRev);
                if (cid.HasValue)
                    signupSeries.Add(0);
                else
                    signupSeries.Add(await _db.Companies.CountAsync(c => c.CreatedAt >= dayStart && c.CreatedAt < dayEnd, cancellationToken).ConfigureAwait(false));
            }
        }
        else
        {
            for (var m = new DateTime(start.Year, start.Month, 1); m <= end; m = m.AddMonths(1))
            {
                labels.Add(m.ToString("MMM"));
                var monthEnd = m.AddMonths(1);
                var mDate = DateOnly.FromDateTime(m);
                var monthEndDate = DateOnly.FromDateTime(monthEnd);
                var salesQuery = _db.Sales.Where(s => s.SaleDate >= m && s.SaleDate < monthEnd && s.Status == "completed");
                if (cid.HasValue) salesQuery = salesQuery.Where(s => s.CompanyId == cid.Value);
                var salesRev = await salesQuery.SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);
                // Only include subscription revenue for platform-wide (superadmin) view
                decimal subRev = 0;
                if (!cid.HasValue)
                {
                    var subQuery = _db.Subscriptions.AsNoTracking()
                        .Where(s => s.Status == "active" && s.StartDate >= mDate && s.StartDate < monthEndDate);
                    subRev = await subQuery
                        .Join(_db.SubscriptionPlans.AsNoTracking(), s => s.PlanId, p => p.PlanId, (s, p) => p.Price)
                        .SumAsync(cancellationToken)
                        .ConfigureAwait(false);
                }
                revenueSeries.Add(salesRev + subRev);
                if (cid.HasValue)
                    signupSeries.Add(0);
                else
                    signupSeries.Add(await _db.Companies.CountAsync(c => c.CreatedAt >= m && c.CreatedAt < monthEnd, cancellationToken).ConfigureAwait(false));
            }
        }

        List<PlanCountDto> planCounts;
        if (cid.HasValue)
        {
            planCounts = await _db.Subscriptions
                .AsNoTracking()
                .Where(s => s.CompanyId == cid.Value && s.Status == "active")
                .Join(_db.SubscriptionPlans, s => s.PlanId, p => p.PlanId, (s, p) => p.PlanName)
                .GroupBy(x => x)
                .Select(g => new PlanCountDto { PlanName = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
        }
        else
        {
            planCounts = await _db.Subscriptions
                .AsNoTracking()
                .Where(s => s.Status == "active")
                .Join(_db.SubscriptionPlans, s => s.PlanId, p => p.PlanId, (s, p) => p.PlanName)
                .GroupBy(x => x)
                .Select(g => new PlanCountDto { PlanName = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
        }

        var trendLabels = new List<string>();
        var trendSeries = new List<decimal>();
        for (var m = end.AddMonths(-6); m <= end; m = m.AddMonths(1))
        {
            trendLabels.Add(m.ToString("MMM"));
            var monthEnd = m.AddMonths(1);
            var mDate = DateOnly.FromDateTime(m);
            var monthEndDate = DateOnly.FromDateTime(monthEnd);
            var subQuery = _db.Subscriptions.Where(s => s.StartDate < monthEndDate);
            if (cid.HasValue) subQuery = subQuery.Where(s => s.CompanyId == cid.Value);
            var activeQuery = subQuery.Where(s => s.EndDate >= mDate && s.Status == "active");
            var active = await activeQuery.CountAsync(cancellationToken).ConfigureAwait(false);
            var total = await subQuery.CountAsync(cancellationToken).ConfigureAwait(false);
            trendSeries.Add(total > 0 ? Math.Round(100m * active / total, 1) : 0);
        }

        // ── Store-scoped additional charts (Owner/Admin) ─────────────────────────
        var catLabels = new List<string>();
        var catData = new List<decimal>();
        var empLabels = new List<string>();
        var empData = new List<int>();
        var invHealthLabels = new List<string>();
        var invHealthData = new List<decimal>();

        if (cid.HasValue)
        {
            // Sales by category: revenue per category within the selected date range
            var salesByCat = await _db.SaleItems
                .AsNoTracking()
                .Where(si => si.Sale.CompanyId == cid.Value && si.Sale.Status == "completed"
                          && si.Sale.SaleDate >= start && si.Sale.SaleDate <= end)
                .GroupBy(si => si.Product.Category.CategoryName)
                .Select(g => new { Name = g.Key, Total = g.Sum(si => si.Price * si.Quantity) })
                .OrderByDescending(x => x.Total)
                .Take(6)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            catLabels = salesByCat.Select(x => x.Name).ToList();
            catData = salesByCat.Select(x => x.Total).ToList();

            // Employee activity: count of active employees per role in this store
            var empCounts = await _db.Users
                .AsNoTracking()
                .Where(u => u.CompanyId == cid.Value && u.IsActive
                         && (u.Role == "manager" || u.Role == "cashier" || u.Role == "accounting"))
                .GroupBy(u => u.Role)
                .Select(g => new { Role = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            var roleOrder = new[] { "manager", "cashier", "accounting" };
            foreach (var role in roleOrder)
            {
                var match = empCounts.FirstOrDefault(e => e.Role == role);
                empLabels.Add(char.ToUpper(role[0]) + role[1..]);
                empData.Add(match?.Count ?? 0);
            }

            // Inventory health: % of products at or above minimum stock level, grouped by category
            var invByCat = await _db.Products
                .AsNoTracking()
                .Where(p => p.CompanyId == cid.Value && p.Status == "active")
                .GroupBy(p => p.Category.CategoryName)
                .Select(g => new
                {
                    Name = g.Key,
                    Total = g.Count(),
                    Healthy = g.Count(p => p.CurrentStock >= p.MinLevel)
                })
                .OrderByDescending(x => x.Total)
                .Take(7)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            invHealthLabels = invByCat.Select(x => x.Name).ToList();
            invHealthData = invByCat.Select(x => x.Total > 0 ? Math.Round(100m * x.Healthy / x.Total, 1) : 0m).ToList();
        }

        return Ok(new DashboardChartsDto
        {
            RevenueLabels = labels,
            RevenueSeries = revenueSeries,
            SignupLabels = labels,
            SignupSeries = signupSeries,
            SubscriptionsByPlan = planCounts,
            TrendLabels = trendLabels,
            TrendSeries = trendSeries,
            SalesByCategoryLabels = catLabels,
            SalesByCategoryData = catData,
            EmployeeActivityLabels = empLabels,
            EmployeeActivityData = empData,
            InventoryHealthLabels = invHealthLabels,
            InventoryHealthData = invHealthData,
        });
    }
}
