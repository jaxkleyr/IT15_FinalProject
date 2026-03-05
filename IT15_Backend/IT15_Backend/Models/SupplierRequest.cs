using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class SupplierRequest
{
    public int RequestId { get; set; }

    public int CompanyId { get; set; }

    public int RequestedBy { get; set; }

    public string SupplierName { get; set; } = null!;

    public string ContactInfo { get; set; } = null!;

    public string Address { get; set; } = null!;

    public string Reason { get; set; } = null!;

    public string Status { get; set; } = null!;

    public int? ReviewedBy { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;

    public virtual User RequestedByNavigation { get; set; } = null!;

    public virtual User? ReviewedByNavigation { get; set; }
}
