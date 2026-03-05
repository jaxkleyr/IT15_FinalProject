using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class InventoryMovement
{
    public int InventoryMovementId { get; set; }

    public int ProductId { get; set; }

    public int QuantityChange { get; set; }

    public string MovementType { get; set; } = null!;

    public string? ReferenceType { get; set; }

    public string? ReferenceId { get; set; }

    public int CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual User CreatedByNavigation { get; set; } = null!;

    public virtual Product Product { get; set; } = null!;
}
