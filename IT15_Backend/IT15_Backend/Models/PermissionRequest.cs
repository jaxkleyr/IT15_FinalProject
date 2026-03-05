using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class PermissionRequest
{
    public int RequestId { get; set; }

    public int CompanyId { get; set; }

    public int RequestedBy { get; set; }

    public string RequestType { get; set; } = null!;

    public string Status { get; set; } = null!;

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;

    public virtual User RequestedByNavigation { get; set; } = null!;
}
