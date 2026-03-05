namespace IT15_Backend.DTOs;

public class PermissionRequestListItemDto
{
    public int RequestId { get; set; }
    public string RequestType { get; set; } = null!;
    public string UserName { get; set; } = null!;
    public string UserEmail { get; set; } = null!;
    public string Status { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public string? Notes { get; set; }
}
