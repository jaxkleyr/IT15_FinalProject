using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Expense
{
    public int ExpenseId { get; set; }

    public int CompanyId { get; set; }

    public DateOnly ExpenseDate { get; set; }

    public string Category { get; set; } = null!;

    public string Description { get; set; } = null!;

    public decimal Amount { get; set; }

    public string PaymentMethod { get; set; } = null!;

    public bool ReceiptAttached { get; set; }

    public string? ReceiptUrl { get; set; }

    public string Status { get; set; } = null!;

    public int CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;

    public virtual User CreatedByNavigation { get; set; } = null!;
}
