using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class AuditLog
{
    public int AuditLogId { get; set; }

    public int UserId { get; set; }

    public int? CompanyId { get; set; }

    public string ModuleName { get; set; } = null!;

    public string? SubmoduleName { get; set; }

    public string ActionType { get; set; } = null!;

    public int? ReferenceId { get; set; }

    public string? Details { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Company? Company { get; set; }

    public virtual User User { get; set; } = null!;
}
