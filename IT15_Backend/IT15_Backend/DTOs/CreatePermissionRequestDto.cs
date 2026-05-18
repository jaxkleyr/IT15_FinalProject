using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class CreatePermissionRequestDto
{
    [Required]
    [MaxLength(30)]
    public string RequestType { get; set; } = null!; // e.g. "profile_update"

    [MaxLength(2000)]
    public string? Notes { get; set; }   // JSON for profile_update: { "fullName", "email", "contactNumber" }
}
