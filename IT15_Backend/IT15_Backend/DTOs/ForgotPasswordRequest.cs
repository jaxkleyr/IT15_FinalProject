using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class ForgotPasswordRequest
{
    [Required]
    [EmailAddress]
    [MaxLength(80)]
    public string? Email { get; set; }
    public string? CaptchaToken { get; set; }
}
