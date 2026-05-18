using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class RegisterRequest
{
    [Required]
    [MaxLength(50)]
    public string StoreName { get; set; } = null!;

    [Required]
    [EmailAddress]
    [MaxLength(80)]
    public string BusinessEmail { get; set; } = null!;

    [MaxLength(11)]
    public string? Phone { get; set; }

    [Required]
    [MaxLength(60)]
    public string OwnerName { get; set; } = null!;

    [Required]
    [MinLength(12)]
    public string Password { get; set; } = null!;

    [MaxLength(60)]
    public string? Region { get; set; }
    [MaxLength(80)]
    public string? Street { get; set; }
    [MaxLength(80)]
    public string? Barangay { get; set; }
    [MaxLength(80)]
    public string? City { get; set; }
    [MaxLength(80)]
    public string? Province { get; set; }
    [MaxLength(60)]
    public string? Country { get; set; }
    [MaxLength(20)]
    public string? ZipCode { get; set; }
    [MaxLength(20)]
    public string? StoreContactNumber { get; set; }
    [EmailAddress]
    [MaxLength(80)]
    public string? StoreEmail { get; set; }
    [MaxLength(80)]
    public string? ReceiptDisplayName { get; set; }
    [MaxLength(40)]
    public string? SubscriptionPlan { get; set; }
    [MaxLength(500)]
    public string? LogoUrl { get; set; }
}
