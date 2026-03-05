using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Refund
{
    public int RefundId { get; set; }

    public int SaleId { get; set; }

    public decimal Amount { get; set; }

    public string Reason { get; set; } = null!;

    public string Status { get; set; } = null!;

    public int? ApprovedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual User? ApprovedByNavigation { get; set; }

    public virtual Sale Sale { get; set; } = null!;
}
