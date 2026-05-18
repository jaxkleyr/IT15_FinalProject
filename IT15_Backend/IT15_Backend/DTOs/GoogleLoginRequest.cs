using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class GoogleLoginRequest
{
    [MaxLength(4096)]
    public string? IdToken { get; set; }

    [MaxLength(4096)]
    public string? AccessToken { get; set; }
    public string? CaptchaToken { get; set; }
}
