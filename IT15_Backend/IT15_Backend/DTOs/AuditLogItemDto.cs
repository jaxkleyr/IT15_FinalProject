namespace IT15_Backend.DTOs;

public class AuditLogItemDto
{
    public int AuditLogId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = null!;
    public string? Role { get; set; }
    public int? CompanyId { get; set; }
    public string? CompanyName { get; set; }
    public string ModuleName { get; set; } = null!;
    public string? SubmoduleName { get; set; }
    public string ActionType { get; set; } = null!;
    public int? ReferenceId { get; set; }
    public string? Details { get; set; }
    public DateTime CreatedAt { get; set; }
}
