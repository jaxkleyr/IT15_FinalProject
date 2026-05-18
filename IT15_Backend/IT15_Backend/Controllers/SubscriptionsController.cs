using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/subscriptions")]
public class SubscriptionsController : ControllerBase
{
    private readonly AppDbContext _db;

    public SubscriptionsController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Get current active subscription for a company. Also auto-activates any scheduled
    /// subscription when the active one has expired.
    /// </summary>
    [HttpGet("current")]
    [ProducesResponseType(typeof(CurrentSubscriptionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CurrentSubscriptionDto>> GetCurrent([FromQuery] int companyId, CancellationToken cancellationToken = default)
    {
        // Auto-activate any scheduled subscription when the active one has expired.
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var expiredActive = await _db.Subscriptions
            .Where(s => s.CompanyId == companyId && s.Status == "active" && s.EndDate < today)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        if (expiredActive.Any())
        {
            foreach (var exp in expiredActive)
                exp.Status = "expired";
            var scheduled = await _db.Subscriptions
                .Where(s => s.CompanyId == companyId && s.Status == "scheduled")
                .OrderBy(s => s.StartDate)
                .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            if (scheduled != null)
            {
                scheduled.Status = "active";
                scheduled.StartDate = today;
                scheduled.EndDate = today.AddDays(
                    (await _db.SubscriptionPlans.AsNoTracking()
                        .Where(p => p.PlanId == scheduled.PlanId)
                        .Select(p => p.DurationDays)
                        .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false)));
            }
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }

        var sub = await _db.Subscriptions
            .AsNoTracking()
            .Include(s => s.Plan)
            .Where(s => s.CompanyId == companyId && (s.Status == "active" || s.Status == "trialing"))
            .OrderByDescending(s => s.EndDate)
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        if (sub == null)
        {
            var defaultPlan = await _db.SubscriptionPlans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.PlanId).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            if (defaultPlan == null)
                return NotFound(new { message = "No subscription or plan found." });
            return Ok(new CurrentSubscriptionDto
            {
                SubscriptionId = 0,
                PlanName = defaultPlan.PlanName,
                Price = defaultPlan.Price,
                PriceDisplay = $"₱{defaultPlan.Price:N0}/mo",
                RenewalDate = null,
                Status = "trial",
                Features = (defaultPlan.EnabledModules ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries).Select(s => s.Trim()).ToList(),
                Limits = new Dictionary<string, string>(),
            });
        }

        // Check for an upcoming scheduled (downgrade) subscription
        var pendingSub = await _db.Subscriptions
            .AsNoTracking()
            .Include(s => s.Plan)
            .Where(s => s.CompanyId == companyId && s.Status == "scheduled")
            .OrderBy(s => s.StartDate)
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        var features = (sub.Plan.EnabledModules ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries).Select(s => s.Trim()).ToList();
        return Ok(new CurrentSubscriptionDto
        {
            SubscriptionId = sub.SubscriptionId,
            PlanName = sub.Plan.PlanName,
            Price = sub.Plan.Price,
            PriceDisplay = $"₱{sub.Plan.Price:N0}/mo",
            RenewalDate = sub.EndDate,
            Status = sub.Status,
            Features = features,
            Limits = new Dictionary<string, string> { ["products"] = "Unlimited", ["employees"] = "10", ["storage"] = "50 GB" },
            PendingPlanName = pendingSub?.Plan?.PlanName,
            PendingPlanPrice = pendingSub?.Plan?.Price,
            PendingPlanStartDate = pendingSub?.StartDate,
            PendingSubscriptionId = pendingSub?.SubscriptionId,
        });
    }

    /// <summary>
    /// Get payment/subscription history for a company.
    /// </summary>
    [HttpGet("history")]
    [ProducesResponseType(typeof(List<SubscriptionHistoryItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<SubscriptionHistoryItemDto>>> GetHistory(
        [FromQuery] int companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Subscriptions
            .AsNoTracking()
            .Include(s => s.Plan)
            .Where(s => s.CompanyId == companyId);

        if (from.HasValue)
            query = query.Where(s => s.StartDate.ToDateTime(TimeOnly.MinValue) >= from.Value);
        if (to.HasValue)
            query = query.Where(s => s.EndDate.ToDateTime(TimeOnly.MinValue) <= to.Value);

        var list = await query
            .OrderByDescending(s => s.StartDate)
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

    /// <summary>
    /// Create a new subscription. Upgrades take effect immediately; downgrades are scheduled
    /// to start the day after the current plan's end date.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(SubscriptionHistoryItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SubscriptionHistoryItemDto>> Create([FromBody] CreateSubscriptionRequest request, CancellationToken cancellationToken = default)
    {
        var plan = await _db.SubscriptionPlans.FindAsync([request.PlanId], cancellationToken).ConfigureAwait(false);
        if (plan == null)
            return NotFound(new { message = "Plan not found." });

        // Cancel any existing scheduled (pending downgrade) subscriptions for this company
        var existingScheduled = await _db.Subscriptions
            .Where(s => s.CompanyId == request.CompanyId && s.Status == "scheduled")
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        foreach (var s in existingScheduled)
            s.Status = "cancelled";

        // Get current active subscription (with plan loaded for price comparison)
        var currentActive = await _db.Subscriptions
            .Include(s => s.Plan)
            .Where(s => s.CompanyId == request.CompanyId && (s.Status == "active" || s.Status == "trialing"))
            .OrderByDescending(s => s.EndDate)
            .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);

        // Determine whether this is an upgrade or a downgrade
        bool isDowngrade = currentActive != null && plan.Price < currentActive.Plan.Price;

        DateOnly start;
        string status;

        if (isDowngrade)
        {
            // Downgrade: keep current plan active; schedule the new plan to start after it ends
            start = currentActive!.EndDate.AddDays(1);
            status = "scheduled";
            // Do NOT deactivate the current subscription
        }
        else
        {
            // Upgrade (or first-time): deactivate any existing active/trialing subs immediately
            var existingActive = await _db.Subscriptions
                .Where(s => s.CompanyId == request.CompanyId && (s.Status == "active" || s.Status == "trialing"))
                .ToListAsync(cancellationToken).ConfigureAwait(false);
            foreach (var s in existingActive)
                s.Status = "inactive";

            start = DateOnly.FromDateTime(DateTime.UtcNow);
            status = "active";
        }

        var end = start.AddDays(plan.DurationDays);

        var sub = new Subscription
        {
            CompanyId = request.CompanyId,
            PlanId = request.PlanId,
            StartDate = start,
            EndDate = end,
            PaymentMethod = request.PaymentMethod?.Trim() ?? "paypal",
            Status = status,
        };
        _db.Subscriptions.Add(sub);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new SubscriptionHistoryItemDto
        {
            SubscriptionId = sub.SubscriptionId,
            PlanName = plan.PlanName,
            PlanPrice = plan.Price,
            DurationDays = plan.DurationDays,
            StartDate = sub.StartDate,
            EndDate = sub.EndDate,
            PaymentMethod = sub.PaymentMethod,
            Status = sub.Status,
        });
    }
}
