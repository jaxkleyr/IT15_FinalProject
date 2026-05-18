using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class User
{
    public int UserId { get; set; }

    public int? CompanyId { get; set; }

    public string FullName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string ContactNumber { get; set; } = null!;

    public string PasswordHash { get; set; } = null!;

    public string Role { get; set; } = null!;

    public bool IsActive { get; set; }

    public string? ProfileImageUrl { get; set; }

    public string? GoogleSubject { get; set; }

    public string? GoogleEmail { get; set; }

    public DateTime? GoogleLinkedAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual ICollection<AuditLog> AuditLogs { get; set; } = new List<AuditLog>();

    public virtual ICollection<CashSession> CashSessions { get; set; } = new List<CashSession>();

    public virtual Company? Company { get; set; }

    public virtual ICollection<Expense> Expenses { get; set; } = new List<Expense>();

    public virtual ICollection<InventoryMovement> InventoryMovements { get; set; } = new List<InventoryMovement>();

    public virtual ICollection<PermissionRequest> PermissionRequests { get; set; } = new List<PermissionRequest>();

    public virtual ICollection<PettyCashTransaction> PettyCashTransactionApprovedByNavigations { get; set; } = new List<PettyCashTransaction>();

    public virtual ICollection<PettyCashTransaction> PettyCashTransactionRequestedByNavigations { get; set; } = new List<PettyCashTransaction>();

    public virtual ICollection<PurchaseOrder> PurchaseOrders { get; set; } = new List<PurchaseOrder>();

    public virtual ICollection<Refund> Refunds { get; set; } = new List<Refund>();

    public virtual ICollection<Sale> Sales { get; set; } = new List<Sale>();

    public virtual ICollection<SupplierRequest> SupplierRequestRequestedByNavigations { get; set; } = new List<SupplierRequest>();

    public virtual ICollection<SupplierRequest> SupplierRequestReviewedByNavigations { get; set; } = new List<SupplierRequest>();
}
