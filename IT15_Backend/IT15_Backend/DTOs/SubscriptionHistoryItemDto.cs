namespace IT15_Backend.DTOs;

public class SubscriptionHistoryItemDto
{
    public int SubscriptionId { get; set; }
    public string PlanName { get; set; } = null!;
    public decimal PlanPrice { get; set; }
    public int DurationDays { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string PaymentMethod { get; set; } = null!;
    public string Status { get; set; } = null!;
}
