using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class ResetPasswordRequest
{
    [Required]
    [EmailAddress]
    [MaxLength(80)]
    public string? Email { get; set; }

    [Required]
    [MaxLength(512)]
    public string? Token { get; set; }

    [Required]
    [MinLength(12)]
    [MaxLength(128)]
    public string? NewPassword { get; set; }
    public string? CaptchaToken { get; set; }
}
