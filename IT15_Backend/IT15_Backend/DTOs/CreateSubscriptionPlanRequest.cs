using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class CreateSubscriptionPlanRequest
{
    [Required]
    [MaxLength(30)]
    public string PlanName { get; set; } = null!;

    [Range(0, 9999999)]
    public decimal Price { get; set; }

    [Range(1, 3650)]
    public int DurationDays { get; set; }

    [MaxLength(255)]
    public string? EnabledModules { get; set; }
    public bool IsActive { get; set; } = true;
}
