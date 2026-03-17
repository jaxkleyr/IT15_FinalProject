using System;

namespace IT15_Backend.Models;

/// <summary>
/// Generic key-value store for accounting module data (Chart of Accounts,
/// Fixed Assets, Journal Entries, Bank Reconciliation) per company.
/// One row per CompanyId + RecordKey combination.
/// </summary>
public class AccountingRecord
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    /// <summary>Short identifier: "coa", "assets", "journal", "bankrecon".</summary>
    public string RecordKey { get; set; } = null!;
    /// <summary>Full JSON payload — serialized array or object.</summary>
    public string Data { get; set; } = "[]";
    public DateTime UpdatedAt { get; set; }
}
