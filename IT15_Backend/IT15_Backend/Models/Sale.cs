using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Sale
{
    public int SaleId { get; set; }

    public int CompanyId { get; set; }

    public int CashierId { get; set; }

    public decimal TotalAmount { get; set; }

    public string PaymentMethod { get; set; } = null!;

    public DateTime SaleDate { get; set; }

    public string Status { get; set; } = null!;

    public virtual User Cashier { get; set; } = null!;

    public virtual Company Company { get; set; } = null!;

    public virtual ICollection<Refund> Refunds { get; set; } = new List<Refund>();

    public virtual ICollection<SaleItem> SaleItems { get; set; } = new List<SaleItem>();
}
