namespace IT15_Backend.DTOs;

public class CreatePermissionRequestDto
{
    public string RequestType { get; set; } = null!; // e.g. "profile_update"
    public string? Notes { get; set; }   // JSON for profile_update: { "fullName", "email", "contactNumber" }
}
