namespace IT15_Backend.DTOs;

public class RegisterRequest
{
    public string StoreName { get; set; } = null!;
    public string BusinessEmail { get; set; } = null!;
    public string? Phone { get; set; }
    public string OwnerName { get; set; } = null!;
    public string Password { get; set; } = null!;
    public string? Region { get; set; }
    public string? Street { get; set; }
    public string? Barangay { get; set; }
    public string? City { get; set; }
    public string? Province { get; set; }
    public string? Country { get; set; }
    public string? ZipCode { get; set; }
    public string? StoreContactNumber { get; set; }
    public string? StoreEmail { get; set; }
    public string? ReceiptDisplayName { get; set; }
    public string? SubscriptionPlan { get; set; }
    public string? LogoUrl { get; set; }
}
