using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Product
{
    public int ProductId { get; set; }

    public int CompanyId { get; set; }

    public int CategoryId { get; set; }

    public int BrandId { get; set; }

    public string ProductName { get; set; } = null!;

    public decimal CostPrice { get; set; }

    public decimal SellingPrice { get; set; }

    public DateOnly? ExpiryDate { get; set; }

    public int CurrentStock { get; set; }

    public int MinLevel { get; set; }

    public string Status { get; set; } = null!;

    public string? ImageUrl { get; set; }

    public virtual Brand Brand { get; set; } = null!;

    public virtual Category Category { get; set; } = null!;

    public virtual Company Company { get; set; } = null!;

    public virtual ICollection<InventoryMovement> InventoryMovements { get; set; } = new List<InventoryMovement>();

    public virtual ICollection<PurchaseOrderItem> PurchaseOrderItems { get; set; } = new List<PurchaseOrderItem>();

    public virtual ICollection<SaleItem> SaleItems { get; set; } = new List<SaleItem>();
}
