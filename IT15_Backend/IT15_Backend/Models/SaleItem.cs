using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class SaleItem
{
    public int SaleItemId { get; set; }

    public int SaleId { get; set; }

    public int ProductId { get; set; }

    public int Quantity { get; set; }

    public decimal Price { get; set; }

    /// <summary>Original/list price before discount or price change. When null, no discount was applied.</summary>
    public decimal? OriginalPrice { get; set; }

    public virtual Product Product { get; set; } = null!;

    public virtual Sale Sale { get; set; } = null!;
}
