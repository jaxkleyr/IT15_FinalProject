namespace IT15_Backend.DTOs;

public class PurchaseOrderListItemDto
{
    public int PurchaseOrderId { get; set; }
    public string? PoNumber { get; set; }
    public string SupplierName { get; set; } = null!;
    public int ItemsCount { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public DateTime? ReceivedAt { get; set; }
    public DateTime? PaymentDueDate { get; set; }
}
