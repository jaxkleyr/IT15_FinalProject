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
}

public class CreateSubscriptionRequest
{
    public int CompanyId { get; set; }
    public int PlanId { get; set; }
    public string PaymentMethod { get; set; } = "paypal";
    public string? PayPalSubscriptionId { get; set; }
}
