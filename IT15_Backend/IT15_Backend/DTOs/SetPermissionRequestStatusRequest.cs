namespace IT15_Backend.DTOs;

public class SetPermissionRequestStatusRequest
{
    public string Status { get; set; } = null!; // "approved" | "rejected"
}
