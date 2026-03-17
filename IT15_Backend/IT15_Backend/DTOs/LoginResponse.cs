namespace IT15_Backend.DTOs;

public class LoginResponse
{
    public int UserId { get; set; }
    public string Email { get; set; } = null!;
    public string FullName { get; set; } = null!;
    public string Role { get; set; } = null!;
    public int? CompanyId { get; set; }
    /// <summary>True when the user logged in with a default/temporary password; they should be prompted to change it.</summary>
    public bool MustChangePassword { get; set; }
    /// <summary>JWT access token issued by the server.</summary>
    public string? AccessToken { get; set; }
}
