namespace IT15_Backend.DTOs;

public class SupplierListItemDto
{
    public int SupplierId { get; set; }
    public string SupplierName { get; set; } = null!;
    public string? ContactPerson { get; set; }
    public string? Email { get; set; }
    public string? ContactNumber { get; set; }
    public string? Address { get; set; }
    public string Status { get; set; } = null!;
    public DateTime? CreatedAt { get; set; }
}

public class CreateSupplierRequest
{
    public string SupplierName { get; set; } = null!;
    public string? ContactPerson { get; set; }
    public string? Email { get; set; }
    public string? ContactNumber { get; set; }
    public string? Address { get; set; }
    public string Status { get; set; } = "active";
    public int CompanyId { get; set; }
}

public class UpdateSupplierRequest
{
    public string? SupplierName { get; set; }
    public string? ContactPerson { get; set; }
    public string? Email { get; set; }
    public string? ContactNumber { get; set; }
    public string? Address { get; set; }
    public string? Status { get; set; }
}
