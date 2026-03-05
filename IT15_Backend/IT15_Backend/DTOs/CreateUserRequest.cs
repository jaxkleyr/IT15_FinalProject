using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class CreateUserRequest
{
    [Required]
    [MaxLength(60)]
    public string FullName { get; set; } = null!;

    [Required]
    [EmailAddress]
    [MaxLength(80)]
    public string Email { get; set; } = null!;

    [Required]
    [MaxLength(20)]
    public string ContactNumber { get; set; } = null!;

    [Required]
    [MinLength(12, ErrorMessage = "Password must be at least 12 characters.")]
    public string Password { get; set; } = null!;

    [Required]
    [MaxLength(30)]
    public string Role { get; set; } = null!;

    /// <summary>Optional. When set, user is scoped to this company (e.g. owner creating employee).</summary>
    public int? CompanyId { get; set; }
}
