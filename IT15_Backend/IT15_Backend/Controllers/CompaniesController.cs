using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/companies")]
public class CompaniesController : ControllerBase
{
    private readonly AppDbContext _db;

    public CompaniesController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Get all companies (stores) for Store Management. Includes current plan/subscription status from latest subscription.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(List<CompanyStoreSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CompanyStoreSummaryDto>>> GetAll(CancellationToken cancellationToken = default)
    {
        // Precompute per-company aggregates so each admin account (owner) is clearly linked
        // to its store and key metrics are available in Store Management.
        var now = DateTime.UtcNow;
        var from = now.AddDays(-30);

        var revenueByCompany = await _db.Sales
            .AsNoTracking()
            .Where(s => s.SaleDate >= from && s.Status == "completed")
            .GroupBy(s => s.CompanyId)
            .Select(g => new { g.Key, Revenue = g.Sum(s => s.TotalAmount) })
            .ToDictionaryAsync(x => x.Key, x => x.Revenue, cancellationToken)
            .ConfigureAwait(false);

        var lastActivityByCompany = await _db.Sales
            .AsNoTracking()
            .GroupBy(s => s.CompanyId)
            .Select(g => new { g.Key, Last = g.Max(s => s.SaleDate) })
            .ToDictionaryAsync(x => x.Key, x => (DateTime?)x.Last, cancellationToken)
            .ConfigureAwait(false);

        var activeUsersByCompany = await _db.Users
            .AsNoTracking()
            .Where(u => u.CompanyId != null && u.IsActive)
            .GroupBy(u => u.CompanyId!.Value)
            .Select(g => new { CompanyId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CompanyId, x => x.Count, cancellationToken)
            .ConfigureAwait(false);

        var companies = await _db.Companies
            .AsNoTracking()
            .Include(c => c.Subscriptions)
            .ThenInclude(s => s.Plan)
            .Include(c => c.Users)
            .OrderBy(c => c.CreatedAt)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var result = companies.Select(c =>
        {
            var latestSub = c.Subscriptions.OrderByDescending(s => s.EndDate).FirstOrDefault();
            var owner = c.Users?.FirstOrDefault(u => string.Equals(u.Role, "owner", StringComparison.OrdinalIgnoreCase));
            return new CompanyStoreSummaryDto
            {
                CompanyId = c.CompanyId,
                CompanyName = c.CompanyName,
                Status = c.Status,
                CreatedAt = c.CreatedAt,
                ContactEmail = c.ContactEmail,
                ContactNumber = c.ContactNumber,
                Address = c.Address,
                OwnerName = owner?.FullName,
                CurrentPlanName = latestSub?.Plan?.PlanName,
                CurrentPlanPrice = latestSub?.Plan?.Price,
                SubscriptionStatus = latestSub?.Status,
                OwnerEmail = owner?.Email,
                ActiveUsersCount = activeUsersByCompany.TryGetValue(c.CompanyId, out var userCount) ? userCount : 0,
                Last30DaysRevenue = revenueByCompany.TryGetValue(c.CompanyId, out var revenue) ? revenue : 0m,
                LastActivityAt = lastActivityByCompany.TryGetValue(c.CompanyId, out var last) ? last : null,
                LogoUrl = c.LogoUrl,
            };
        }).ToList();

        return Ok(result);
    }

    /// <summary>
    /// Get subscription history for a company (for Subscription History modal).
    /// </summary>
    [HttpGet("{id:int}/subscriptions")]
    [ProducesResponseType(typeof(List<SubscriptionHistoryItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<List<SubscriptionHistoryItemDto>>> GetSubscriptions(int id, CancellationToken cancellationToken = default)
    {
        var exists = await _db.Companies.AnyAsync(c => c.CompanyId == id, cancellationToken).ConfigureAwait(false);
        if (!exists)
            return NotFound();

        var list = await _db.Subscriptions
            .AsNoTracking()
            .Where(s => s.CompanyId == id)
            .OrderByDescending(s => s.EndDate)
            .Select(s => new SubscriptionHistoryItemDto
            {
                SubscriptionId = s.SubscriptionId,
                PlanName = s.Plan.PlanName,
                PlanPrice = s.Plan.Price,
                DurationDays = s.Plan.DurationDays,
                StartDate = s.StartDate,
                EndDate = s.EndDate,
                PaymentMethod = s.PaymentMethod,
                Status = s.Status,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }
}
