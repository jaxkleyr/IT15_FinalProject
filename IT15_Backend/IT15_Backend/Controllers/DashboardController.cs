using IT15_Backend.Data;
using IT15_Backend.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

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
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        decimal monthlyRevenue;

        if (companyId.HasValue && companyId.Value > 0)
        {
            // Store-scoped: one store, its subscription, and its revenue only
            var cid = companyId.Value;
            monthlyRevenue = await _db.Sales
                .Where(s => s.CompanyId == cid && s.SaleDate >= monthStart && s.Status == "completed")
                .SumAsync(s => s.TotalAmount, cancellationToken)
                .ConfigureAwait(false);
            var activeSubs = await _db.Subscriptions
                .CountAsync(s => s.CompanyId == cid && s.Status == "active", cancellationToken)
                .ConfigureAwait(false);
            return Ok(new DashboardStatsDto
            {
                TotalStores = 1,
                ActiveSubscriptions = activeSubs,
                MonthlyRevenue = monthlyRevenue,
                SystemAlertsCount = 0,
            });
        }

        var totalStores = await _db.Companies.CountAsync(cancellationToken).ConfigureAwait(false);
        var activeSubscriptions = await _db.Subscriptions.CountAsync(s => s.Status == "active", cancellationToken).ConfigureAwait(false);
        monthlyRevenue = await _db.Sales
            .Where(s => s.SaleDate >= monthStart && s.Status == "completed")
            .SumAsync(s => s.TotalAmount, cancellationToken)
            .ConfigureAwait(false);

        return Ok(new DashboardStatsDto
        {
            TotalStores = totalStores,
            ActiveSubscriptions = activeSubscriptions,
            MonthlyRevenue = monthlyRevenue,
            SystemAlertsCount = 0,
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
        var cid = companyId.HasValue && companyId.Value > 0 ? companyId : null;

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
                var revenueQuery = _db.Sales.Where(s => s.SaleDate >= dayStart && s.SaleDate < dayEnd && s.Status == "completed");
                if (cid.HasValue) revenueQuery = revenueQuery.Where(s => s.CompanyId == cid.Value);
                revenueSeries.Add(await revenueQuery.SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false));
                if (cid.HasValue)
                    signupSeries.Add(0); // Store dashboard: no "new signups" per day for one store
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
                var revenueQuery = _db.Sales.Where(s => s.SaleDate >= m && s.SaleDate < monthEnd && s.Status == "completed");
                if (cid.HasValue) revenueQuery = revenueQuery.Where(s => s.CompanyId == cid.Value);
                revenueSeries.Add(await revenueQuery.SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false));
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

        return Ok(new DashboardChartsDto
        {
            RevenueLabels = labels,
            RevenueSeries = revenueSeries,
            SignupLabels = labels,
            SignupSeries = signupSeries,
            SubscriptionsByPlan = planCounts,
            TrendLabels = trendLabels,
            TrendSeries = trendSeries,
        });
    }
}
