using System;

namespace IT15_Backend.DTOs;

public class CompanyStoreSummaryDto
{
    public int CompanyId { get; set; }
    public string CompanyName { get; set; } = null!;
    public string Status { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactNumber { get; set; }
    public string? Address { get; set; }
    public string? OwnerName { get; set; }

    public string? CurrentPlanName { get; set; }
    public decimal? CurrentPlanPrice { get; set; }
    public string? SubscriptionStatus { get; set; }

    /// <summary>Owner (store admin) email so Super Admin can see which account owns the company.</summary>
    public string? OwnerEmail { get; set; }

    /// <summary>Number of active (IsActive=true) users linked to this company.</summary>
    public int ActiveUsersCount { get; set; }

    /// <summary>Total completed sales in the last 30 days for this company (for Store Management overview).</summary>
    public decimal Last30DaysRevenue { get; set; }

    /// <summary>Last recorded activity date for this company (based on latest sale, if any).</summary>
    public DateTime? LastActivityAt { get; set; }

    /// <summary>Optional store/company logo URL.</summary>
    public string? LogoUrl { get; set; }
}

