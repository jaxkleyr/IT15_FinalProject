namespace IT15_Backend.DTOs;

public class CurrentSubscriptionDto
{
    public int SubscriptionId { get; set; }
    public string PlanName { get; set; } = null!;
    public decimal Price { get; set; }
    public string PriceDisplay { get; set; } = null!;
    public DateOnly? RenewalDate { get; set; }
    public string Status { get; set; } = null!;
    public List<string> Features { get; set; } = new();
    public Dictionary<string, string> Limits { get; set; } = new();
    /// <summary>Name of the plan that will activate after the current one expires (downgrade scheduled).</summary>
    public string? PendingPlanName { get; set; }
    /// <summary>Price of the pending downgrade plan.</summary>
    public decimal? PendingPlanPrice { get; set; }
    /// <summary>Date the pending (downgraded) plan starts.</summary>
    public DateOnly? PendingPlanStartDate { get; set; }
    /// <summary>SubscriptionId of the scheduled subscription.</summary>
    public int? PendingSubscriptionId { get; set; }
}

public class CreateSubscriptionRequest
{
    public int CompanyId { get; set; }
    public int PlanId { get; set; }
    public string PaymentMethod { get; set; } = "paypal";
    public string? PayPalSubscriptionId { get; set; }
    /// <summary>Set when payment was completed via PayMongo (GCash/PayMaya).</summary>
    public string? PayMongoPaymentIntentId { get; set; }
}
