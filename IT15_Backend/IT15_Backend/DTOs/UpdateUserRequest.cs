using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class UpdateUserRequest
{
    [MaxLength(60)]
    public string? FullName { get; set; }

    [EmailAddress]
    [MaxLength(80)]
    public string? Email { get; set; }

    [MaxLength(11)]
    public string? ContactNumber { get; set; }

    [MaxLength(30)]
    public string? Role { get; set; }

    public bool? IsActive { get; set; }

    [MaxLength(500)]
    public string? ProfileImageUrl { get; set; }
}
