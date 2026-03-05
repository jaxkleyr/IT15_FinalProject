using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Supplier
{
    public int SupplierId { get; set; }

    public int CompanyId { get; set; }

    public string SupplierName { get; set; } = null!;

    public string ContactInfo { get; set; } = null!;

    public string Address { get; set; } = null!;

    public string Status { get; set; } = null!;

    public virtual Company Company { get; set; } = null!;

    public virtual ICollection<PurchaseOrder> PurchaseOrders { get; set; } = new List<PurchaseOrder>();

    public virtual ICollection<SupplierPayment> SupplierPayments { get; set; } = new List<SupplierPayment>();
}
