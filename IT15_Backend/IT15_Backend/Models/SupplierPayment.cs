using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class SupplierPayment
{
    public int SupplierPaymentId { get; set; }

    public int CompanyId { get; set; }

    public int SupplierId { get; set; }

    public int PurchaseOrderId { get; set; }

    public decimal Amount { get; set; }

    public string PaymentMethod { get; set; } = null!;

    public DateOnly DueDate { get; set; }

    public DateOnly? PaymentDate { get; set; }

    public string Status { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;

    public virtual PurchaseOrder PurchaseOrder { get; set; } = null!;

    public virtual Supplier Supplier { get; set; } = null!;
}
