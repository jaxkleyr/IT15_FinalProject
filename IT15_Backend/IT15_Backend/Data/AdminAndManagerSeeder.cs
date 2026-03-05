using IT15_Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Data;

/// <summary>
/// Seeds data for Admin interface (admin@posera.com) and Manager interface (justin@posera.com):
/// Same company; Categories and Brands (admin CRUD) used by Manager Product List;
/// Suppliers (admin CRUD) used by Manager Purchase Orders; Products and POs linked accordingly.
/// </summary>
public static class AdminAndManagerSeeder
{
    public const string AdminEmail = "admin@posera.com";
    public const string ManagerEmail = "justin@posera.com";
    public const string ManagerDefaultPassword = "Manager@POSERA2024!";
    public const string CashierEmail = "cashier@posera.com";
    public const string CashierDefaultPassword = "Cashier@POSERA2024!";
    public const string AccountingEmail = "accounting@posera.com";
    public const string AccountingDefaultPassword = "Accounting@POSERA2024!";

    public static async Task SeedAsync(AppDbContext db)
    {
        var companyId = await db.Companies.AsNoTracking().MinAsync(c => c.CompanyId).ConfigureAwait(false);
        var owner = await db.Users.FirstOrDefaultAsync(u => u.Email == AdminEmail && u.Role == "owner", CancellationToken.None).ConfigureAwait(false);
        if (owner == null)
            return;

        int managerId;

        if (!await db.Users.AnyAsync(u => u.Email == ManagerEmail, CancellationToken.None).ConfigureAwait(false))
        {
            var managerHash = BCrypt.Net.BCrypt.HashPassword(ManagerDefaultPassword, workFactor: 10);
            var manager = new User
            {
                CompanyId = companyId,
                FullName = "Justin Manager",
                Email = ManagerEmail,
                ContactNumber = "09187654321",
                PasswordHash = managerHash,
                Role = "manager",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            };
            db.Users.Add(manager);
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
            managerId = manager.UserId;
        }
        else
        {
            managerId = await db.Users.Where(u => u.Email == ManagerEmail).Select(u => u.UserId).FirstAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.Users.AnyAsync(u => u.Email == CashierEmail, CancellationToken.None).ConfigureAwait(false))
        {
            var cashierHash = BCrypt.Net.BCrypt.HashPassword(CashierDefaultPassword, workFactor: 10);
            db.Users.Add(new User
            {
                CompanyId = companyId,
                FullName = "Jane Cooper",
                Email = CashierEmail,
                ContactNumber = "09171111111",
                PasswordHash = cashierHash,
                Role = "cashier",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.Users.AnyAsync(u => u.Email == AccountingEmail, CancellationToken.None).ConfigureAwait(false))
        {
            var accountingHash = BCrypt.Net.BCrypt.HashPassword(AccountingDefaultPassword, workFactor: 10);
            db.Users.Add(new User
            {
                CompanyId = companyId,
                FullName = "Accountant",
                Email = AccountingEmail,
                ContactNumber = "09172222222",
                PasswordHash = accountingHash,
                Role = "accounting",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.Categories.AnyAsync(c => c.CompanyId == companyId, CancellationToken.None).ConfigureAwait(false))
        {
            db.Categories.AddRange(
                new Category { CompanyId = companyId, CategoryName = "Skincare", Status = "active" },
                new Category { CompanyId = companyId, CategoryName = "Cosmetics", Status = "active" },
                new Category { CompanyId = companyId, CategoryName = "Fragrance", Status = "active" },
                new Category { CompanyId = companyId, CategoryName = "Haircare", Status = "active" }
            );
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.Brands.AnyAsync(b => b.CompanyId == companyId, CancellationToken.None).ConfigureAwait(false))
        {
            db.Brands.AddRange(
                new Brand { CompanyId = companyId, BrandName = "GlowLab", Status = "active" },
                new Brand { CompanyId = companyId, BrandName = "LuxeVisage", Status = "active" },
                new Brand { CompanyId = companyId, BrandName = "NaturePure", Status = "active" },
                new Brand { CompanyId = companyId, BrandName = "ScentEssence", Status = "active" }
            );
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.Suppliers.AnyAsync(s => s.CompanyId == companyId, CancellationToken.None).ConfigureAwait(false))
        {
            db.Suppliers.AddRange(
                new Supplier { CompanyId = companyId, SupplierName = "BeautySupplies Inc.", ContactInfo = "contact@beautysupplies.com", Address = "123 Commerce Blvd, Manila", Status = "active" },
                new Supplier { CompanyId = companyId, SupplierName = "Global Cosmetics", ContactInfo = "sales@globalcosmetics.com", Address = "456 Trade Ave, Cebu", Status = "active" },
                new Supplier { CompanyId = companyId, SupplierName = "Pure Organics Ltd.", ContactInfo = "orders@pureorganics.com", Address = "789 Green St, Davao", Status = "active" }
            );
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        var categoryIds = await db.Categories.Where(c => c.CompanyId == companyId).OrderBy(c => c.CategoryId).Select(c => c.CategoryId).ToListAsync(CancellationToken.None).ConfigureAwait(false);
        var brandIds = await db.Brands.Where(b => b.CompanyId == companyId).OrderBy(b => b.BrandId).Select(b => b.BrandId).ToListAsync(CancellationToken.None).ConfigureAwait(false);
        var supplierIds = await db.Suppliers.Where(s => s.CompanyId == companyId).OrderBy(s => s.SupplierId).Select(s => s.SupplierId).ToListAsync(CancellationToken.None).ConfigureAwait(false);

        if (categoryIds.Count < 3 || brandIds.Count < 4 || supplierIds.Count < 3)
            return;

        if (!await db.Products.AnyAsync(p => p.CompanyId == companyId, CancellationToken.None).ConfigureAwait(false))
        {
            var products = new List<Product>
            {
                new() { CompanyId = companyId, CategoryId = categoryIds[0], BrandId = brandIds[0], ProductName = "Hydrating Facial Serum", CostPrice = 450, SellingPrice = 899, ExpiryDate = new DateOnly(2026, 12, 15), CurrentStock = 45, MinLevel = 20, Status = "active" },
                new() { CompanyId = companyId, CategoryId = categoryIds[1], BrandId = brandIds[1], ProductName = "Matte Lipstick - Ruby", CostPrice = 200, SellingPrice = 450, ExpiryDate = new DateOnly(2027, 6, 20), CurrentStock = 2, MinLevel = 15, Status = "active" },
                new() { CompanyId = companyId, CategoryId = categoryIds[0], BrandId = brandIds[2], ProductName = "Vitamin C Day Cream", CostPrice = 600, SellingPrice = 1200, ExpiryDate = new DateOnly(2026, 8, 10), CurrentStock = 120, MinLevel = 30, Status = "active" },
                new() { CompanyId = companyId, CategoryId = categoryIds[2], BrandId = brandIds[3], ProductName = "Rose Perfume 50ml", CostPrice = 800, SellingPrice = 1500, ExpiryDate = new DateOnly(2028, 1, 1), CurrentStock = 8, MinLevel = 10, Status = "active" },
                new() { CompanyId = companyId, CategoryId = categoryIds[0], BrandId = brandIds[2], ProductName = "Aloe Vera Gel 300ml", CostPrice = 150, SellingPrice = 350, ExpiryDate = new DateOnly(2026, 3, 15), CurrentStock = 5, MinLevel = 20, Status = "active" },
                new() { CompanyId = companyId, CategoryId = categoryIds[0], BrandId = brandIds[2], ProductName = "Organic Toner", CostPrice = 300, SellingPrice = 580, ExpiryDate = new DateOnly(2026, 2, 14), CurrentStock = 12, MinLevel = 10, Status = "active" },
                new() { CompanyId = companyId, CategoryId = categoryIds[0], BrandId = brandIds[0], ProductName = "Moisturizing Lotion", CostPrice = 280, SellingPrice = 420, ExpiryDate = new DateOnly(2026, 3, 1), CurrentStock = 20, MinLevel = 15, Status = "active" },
            };
            db.Products.AddRange(products);
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        var productIds = await db.Products.Where(p => p.CompanyId == companyId).OrderBy(p => p.ProductId).Select(p => p.ProductId).ToListAsync(CancellationToken.None).ConfigureAwait(false);
        if (productIds.Count < 5 || !await db.PurchaseOrders.AnyAsync(po => po.CompanyId == companyId, CancellationToken.None).ConfigureAwait(false))
        {
            var po1 = new PurchaseOrder
            {
                SupplierId = supplierIds[0],
                CompanyId = companyId,
                CreatedBy = managerId,
                TotalAmount = 11200,
                Status = "pending",
                CreatedAt = DateTime.UtcNow.AddDays(-2),
            };
            db.PurchaseOrders.Add(po1);
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);

            db.PurchaseOrderItems.Add(new PurchaseOrderItem { PurchaseOrderId = po1.PurchaseOrderId, ProductId = productIds[0], Quantity = 20, UnitCost = 450, LineTotal = 9000 });
            db.PurchaseOrderItems.Add(new PurchaseOrderItem { PurchaseOrderId = po1.PurchaseOrderId, ProductId = productIds[1], Quantity = 10, UnitCost = 200, LineTotal = 2000 });

            var po2 = new PurchaseOrder
            {
                SupplierId = supplierIds[1],
                CompanyId = companyId,
                CreatedBy = managerId,
                TotalAmount = 6000,
                Status = "received",
                CreatedAt = DateTime.UtcNow.AddDays(-5),
            };
            db.PurchaseOrders.Add(po2);
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
            db.PurchaseOrderItems.Add(new PurchaseOrderItem { PurchaseOrderId = po2.PurchaseOrderId, ProductId = productIds[2], Quantity = 10, UnitCost = 600, LineTotal = 6000 });

            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.PermissionRequests.AnyAsync(pr => pr.CompanyId == companyId && pr.RequestType == "PRICE_CHANGE", CancellationToken.None).ConfigureAwait(false))
        {
            db.PermissionRequests.Add(new PermissionRequest
            {
                CompanyId = companyId,
                RequestedBy = managerId,
                RequestType = "PRICE_CHANGE",
                Status = "pending",
                Notes = "Request 20% discount on Moisturizing Lotion — expiring in 22 days.",
                CreatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (!await db.AuditLogs.AnyAsync(a => a.CompanyId == companyId, CancellationToken.None).ConfigureAwait(false))
        {
            db.AuditLogs.AddRange(
                new AuditLog { UserId = owner.UserId, CompanyId = companyId, ModuleName = "Store Management", SubmoduleName = "Categories", ActionType = "CREATE", Details = "Added Skincare, Cosmetics, Fragrance", CreatedAt = DateTime.UtcNow.AddHours(-2) },
                new AuditLog { UserId = owner.UserId, CompanyId = companyId, ModuleName = "Store Management", SubmoduleName = "Brands", ActionType = "CREATE", Details = "Added GlowLab, LuxeVisage, NaturePure, ScentEssence", CreatedAt = DateTime.UtcNow.AddHours(-2) },
                new AuditLog { UserId = owner.UserId, CompanyId = companyId, ModuleName = "Store Management", SubmoduleName = "Suppliers", ActionType = "CREATE", Details = "Added BeautySupplies Inc., Global Cosmetics, Pure Organics", CreatedAt = DateTime.UtcNow.AddHours(-1) },
                new AuditLog { UserId = managerId, CompanyId = companyId, ModuleName = "Products", ActionType = "UPDATE", Details = "Updated price for Hydrating Facial Serum", CreatedAt = DateTime.UtcNow.AddHours(-1) },
                new AuditLog { UserId = managerId, CompanyId = companyId, ModuleName = "Purchase Orders", ActionType = "CREATE", Details = "Created PO for restock", CreatedAt = DateTime.UtcNow }
            );
            await db.SaveChangesAsync(CancellationToken.None).ConfigureAwait(false);
        }
    }
}
