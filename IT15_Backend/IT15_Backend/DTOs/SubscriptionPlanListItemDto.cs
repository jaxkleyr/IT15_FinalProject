namespace IT15_Backend.DTOs;

public class SubscriptionPlanListItemDto
{
    public int PlanId { get; set; }
    public string PlanName { get; set; } = null!;
    public decimal Price { get; set; }
    public int DurationDays { get; set; }
    public string? EnabledModules { get; set; }
    public bool IsActive { get; set; }
}
