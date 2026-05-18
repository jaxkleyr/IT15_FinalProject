using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/subscriptionplans")]
public class SubscriptionPlansController : ControllerBase
{
    private readonly AppDbContext _db;

    public SubscriptionPlansController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Get all subscription plans. When companyId is provided, excludes the trial (FREE) plan
    /// if that company has already used it (one-time trial per company).
    /// </summary>
    [AllowAnonymous]
    [HttpGet]
    [ProducesResponseType(typeof(List<SubscriptionPlanListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<SubscriptionPlanListItemDto>>> GetAll([FromQuery] bool? activeOnly, [FromQuery] int? companyId, CancellationToken cancellationToken = default)
    {
        var query = _db.SubscriptionPlans.AsNoTracking();
        if (activeOnly == true)
            query = query.Where(p => p.IsActive);

        if (companyId.HasValue && companyId.Value > 0)
        {
            var trialPlanIds = await _db.SubscriptionPlans
                .Where(p => p.Price == 0 || p.PlanName.Trim().ToLower() == "free")
                .Select(p => p.PlanId)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            if (trialPlanIds.Count > 0)
            {
                var companyHasUsedTrial = await _db.Subscriptions
                    .AnyAsync(s => s.CompanyId == companyId.Value && trialPlanIds.Contains(s.PlanId), cancellationToken)
                    .ConfigureAwait(false);
                if (companyHasUsedTrial)
                    query = query.Where(p => p.Price != 0 && p.PlanName.Trim().ToUpper() != "FREE");
            }
        }

        var list = await query
            .OrderBy(p => p.PlanId)
            .Select(p => new SubscriptionPlanListItemDto
            {
                PlanId = p.PlanId,
                PlanName = p.PlanName,
                Price = p.Price,
                DurationDays = p.DurationDays,
                EnabledModules = p.EnabledModules,
                IsActive = p.IsActive,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        return Ok(list);
    }

    [HttpPost]
    [Authorize(Policy = "SuperAdminOnly")]
    [ProducesResponseType(typeof(SubscriptionPlanListItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<SubscriptionPlanListItemDto>> Create([FromBody] CreateSubscriptionPlanRequest req, CancellationToken cancellationToken = default)
    {
        if (req == null)
            return BadRequest(new { message = "Request body is required." });
        if (string.IsNullOrWhiteSpace(req.PlanName))
            return BadRequest(new { message = "Plan name is required." });

        var plan = new SubscriptionPlan
        {
            PlanName = req.PlanName.Trim(),
            Price = req.Price,
            DurationDays = req.DurationDays <= 0 ? 30 : req.DurationDays,
            EnabledModules = req.EnabledModules?.Trim(),
            IsActive = req.IsActive,
        };
        _db.SubscriptionPlans.Add(plan);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        var dto = new SubscriptionPlanListItemDto
        {
            PlanId = plan.PlanId,
            PlanName = plan.PlanName,
            Price = plan.Price,
            DurationDays = plan.DurationDays,
            EnabledModules = plan.EnabledModules,
            IsActive = plan.IsActive,
        };
        return Created($"/api/subscriptionplans/{plan.PlanId}", dto);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = "SuperAdminOnly")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<SubscriptionPlanListItemDto>> Update(int id, [FromBody] UpdateSubscriptionPlanRequest req, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(req.PlanName))
            return BadRequest(new { message = "Plan name is required." });

        var plan = await _db.SubscriptionPlans.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (plan == null)
            return NotFound();

        plan.PlanName = req.PlanName.Trim();
        plan.Price = req.Price;
        plan.DurationDays = req.DurationDays <= 0 ? plan.DurationDays : req.DurationDays;
        plan.EnabledModules = req.EnabledModules?.Trim();
        plan.IsActive = req.IsActive;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return Ok(new SubscriptionPlanListItemDto
        {
            PlanId = plan.PlanId,
            PlanName = plan.PlanName,
            Price = plan.Price,
            DurationDays = plan.DurationDays,
            EnabledModules = plan.EnabledModules,
            IsActive = plan.IsActive,
        });
    }

    [HttpPatch("{id:int}/status")]
    [Authorize(Policy = "SuperAdminOnly")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> SetStatus(int id, [FromBody] SetPlanStatusRequest req, CancellationToken cancellationToken = default)
    {
        var plan = await _db.SubscriptionPlans.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (plan == null)
            return NotFound();

        plan.IsActive = req.IsActive;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { isActive = plan.IsActive });
    }
}

public class SetPlanStatusRequest
{
    public bool IsActive { get; set; }
}
