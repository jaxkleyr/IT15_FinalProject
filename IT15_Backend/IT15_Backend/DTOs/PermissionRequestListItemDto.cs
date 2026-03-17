namespace IT15_Backend.DTOs;

public class PermissionRequestListItemDto
{
    public int RequestId { get; set; }
    public string RequestType { get; set; } = null!;
    public string UserName { get; set; } = null!;
    public string UserEmail { get; set; } = null!;
    public string UserRole { get; set; } = string.Empty;
    public string Status { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public string? Notes { get; set; }
    /// <summary>Current (before) field values for before/after comparison in the view modal.</summary>
    public Dictionary<string, string>? CurrentData { get; set; }
    /// <summary>Requested (after) field values for before/after comparison in the view modal.</summary>
    public Dictionary<string, string>? RequestedData { get; set; }
}
