using IT15_Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Data;

/// <summary>
/// Removes all data from the database except the Super Admin user row (superadmin@posera.com).
/// Only the account itself remains; all "data inside" (audit logs, activity, companies, etc.) is deleted.
/// </summary>
public static class DataCleanup
{
    public const string SuperAdminEmail = "superadmin@posera.com";

    public static async Task CleanupExceptSuperAdminAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        // Delete in FK-safe order. Keep only the single User row for superadmin; remove all other data
        // including audit logs and any records tied to that account (no data "inside" the account remains).

        // 1. Leaf tables (no other tables depend on these rows)
        await db.SaleItems.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.Refunds.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.PurchaseOrderItems.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.InventoryMovements.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);

        // 2. Tables that reference Sales, PurchaseOrders, Products, Users, Companies
        await db.Sales.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.PurchaseOrders.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.PermissionRequests.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.SupplierRequests.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.PettyCashTransactions.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.SupplierPayments.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.Expenses.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.CashSessions.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.AuditLogs.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.AccountingTransactions.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);

        // 3. Products (references Categories, Brands, Companies)
        await db.Products.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.Categories.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.Brands.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.Suppliers.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);

        // 4. Subscriptions and company-related
        await db.Subscriptions.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.CompanySettings.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
        await db.PettyCashFunds.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);

        // 5. Delete all users that are NOT the superadmin
        await db.Users
            .Where(u => u.Email != SuperAdminEmail || u.Role != "superadmin")
            .ExecuteDeleteAsync(cancellationToken)
            .ConfigureAwait(false);

        // 6. Delete all companies
        await db.Companies.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);

        // 7. Delete all subscription plans (so only superadmin and empty catalog)
        await db.SubscriptionPlans.ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);

        await db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
    }
}
