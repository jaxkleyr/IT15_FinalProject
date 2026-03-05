using IT15_Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Data;

/// <summary>
/// Seeds Super Admin, Store Admin (for login), default Company, and Permission Requests.
/// </summary>
public static class SuperAdminSeeder
{
    public const string SuperAdminEmail = "superadmin@posera.com";
    /// <summary>Default password for seeded Super Admin. Change after first login in production.</summary>
    public const string SuperAdminDefaultPassword = "SuperAdmin@POSERA2024!";
    public const string DefaultStoreAdminEmail = "admin@posera.com";
    public const string DefaultStoreAdminPassword = "Posera@2026!";

    public static async Task SeedAsync(AppDbContext db)
    {
        // 1. Seed a default company if none (needed for permission requests and store admin).
        var hasCompany = await db.Companies.AnyAsync().ConfigureAwait(false);
        Company? seededCompany = null;
        if (!hasCompany)
        {
            seededCompany = new Company
            {
                CompanyName = "Demo Store",
                Address = "123 Demo St",
                ContactEmail = "demo@posera.com",
                ContactNumber = "09171234567",
                Status = "active",
                CreatedAt = DateTime.UtcNow,
            };
            db.Companies.Add(seededCompany);
        }

        await db.SaveChangesAsync().ConfigureAwait(false);

        // Get first company id for store admin (if we just created it, we have it; else get existing).
        var companyId = seededCompany?.CompanyId ?? await db.Companies.AsNoTracking().MinAsync(c => c.CompanyId).ConfigureAwait(false);

        // 2. Seed Super Admin if none exists.
        var exists = await db.Users
            .AnyAsync(u => u.Email == SuperAdminEmail && u.Role == "superadmin")
            .ConfigureAwait(false);

        if (!exists)
        {
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(SuperAdminDefaultPassword, workFactor: 10);

            var superAdmin = new User
            {
                CompanyId = null,
                FullName = "Super Admin",
                Email = SuperAdminEmail,
                ContactNumber = "00000000000",
                PasswordHash = passwordHash,
                Role = "superadmin",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            };

            db.Users.Add(superAdmin);
        }

        // 3. Seed a default Store Admin (owner role) if none exists — for login and Admin Accounts submodule.
        var hasStoreAdmin = await db.Users
            .AnyAsync(u => u.Role == "owner")
            .ConfigureAwait(false);

        if (!hasStoreAdmin)
        {
            var adminPasswordHash = BCrypt.Net.BCrypt.HashPassword(DefaultStoreAdminPassword, workFactor: 10);

            var storeAdmin = new User
            {
                CompanyId = companyId,
                FullName = "Store Admin",
                Email = DefaultStoreAdminEmail,
                ContactNumber = "09123456789",
                PasswordHash = adminPasswordHash,
                Role = "owner",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            };

            db.Users.Add(storeAdmin);
        }

        // 3b. Seed three subscription plans (Basic, Premium, Enterprise) if none exist; add one subscription for first company.
        var hasPlans = await db.SubscriptionPlans.AnyAsync().ConfigureAwait(false);
        SubscriptionPlan? basicPlan = null;
        if (!hasPlans)
        {
            basicPlan = new SubscriptionPlan { PlanName = "Basic", Price = 29, DurationDays = 30, EnabledModules = null, IsActive = true };
            db.SubscriptionPlans.Add(basicPlan);
            db.SubscriptionPlans.Add(new SubscriptionPlan { PlanName = "Premium", Price = 79, DurationDays = 30, EnabledModules = null, IsActive = true });
            db.SubscriptionPlans.Add(new SubscriptionPlan { PlanName = "Enterprise", Price = 199, DurationDays = 30, EnabledModules = null, IsActive = true });
            await db.SaveChangesAsync().ConfigureAwait(false);
        }

        var firstCompanyIdForSub = await db.Companies.AsNoTracking().MinAsync(c => c.CompanyId).ConfigureAwait(false);
        var hasSubscriptions = await db.Subscriptions.AnyAsync(s => s.CompanyId == firstCompanyIdForSub).ConfigureAwait(false);
        if (!hasSubscriptions)
        {
            var planToUse = basicPlan ?? await db.SubscriptionPlans.AsNoTracking().FirstOrDefaultAsync(p => p.PlanName == "Basic").ConfigureAwait(false)
                ?? await db.SubscriptionPlans.AsNoTracking().FirstOrDefaultAsync().ConfigureAwait(false);
            if (planToUse != null)
            {
                var start = DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(-1));
                db.Subscriptions.Add(new Subscription
                {
                    CompanyId = firstCompanyIdForSub,
                    PlanId = planToUse.PlanId,
                    StartDate = start,
                    EndDate = start.AddDays(planToUse.DurationDays),
                    PaymentMethod = "Card",
                    Status = "active",
                });
                await db.SaveChangesAsync().ConfigureAwait(false);
            }
        }

        // 4. Seed permission requests if none (for Permission Requests submodule).
        var hasPermissionRequests = await db.PermissionRequests.AnyAsync().ConfigureAwait(false);
        if (!hasPermissionRequests)
        {
            var ownerUser = await db.Users
                .FirstOrDefaultAsync(u => u.Role == "owner", cancellationToken: default)
                .ConfigureAwait(false);
            var firstCompanyId = await db.Companies.AsNoTracking().MinAsync(c => c.CompanyId).ConfigureAwait(false);

            if (ownerUser != null)
            {
                db.PermissionRequests.Add(new PermissionRequest
                {
                    CompanyId = firstCompanyId,
                    RequestedBy = ownerUser.UserId,
                    RequestType = "Access Reports",
                    Status = "pending",
                    Notes = "Requesting access to view financial reports and analytics.",
                    CreatedAt = DateTime.UtcNow,
                });
                db.PermissionRequests.Add(new PermissionRequest
                {
                    CompanyId = firstCompanyId,
                    RequestedBy = ownerUser.UserId,
                    RequestType = "Export Data",
                    Status = "pending",
                    Notes = "Requesting permission to export store data and reports.",
                    CreatedAt = DateTime.UtcNow.AddDays(-1),
                });
                await db.SaveChangesAsync().ConfigureAwait(false);
            }
        }

        // 5. Seed a few audit log entries if none (for Audit Logs module).
        var hasAuditLogs = await db.AuditLogs.AnyAsync().ConfigureAwait(false);
        if (!hasAuditLogs)
        {
            var superAdminUser = await db.Users.FirstOrDefaultAsync(u => u.Role == "superadmin", cancellationToken: default).ConfigureAwait(false);
            if (superAdminUser != null)
            {
                db.AuditLogs.Add(new AuditLog
                {
                    UserId = superAdminUser.UserId,
                    CompanyId = null,
                    ModuleName = "User Management",
                    SubmoduleName = "Super Admin Accounts",
                    ActionType = "Viewed list",
                    ReferenceId = null,
                    Details = "Initial load",
                    CreatedAt = DateTime.UtcNow.AddHours(-1),
                });
                db.AuditLogs.Add(new AuditLog
                {
                    UserId = superAdminUser.UserId,
                    CompanyId = null,
                    ModuleName = "Dashboard",
                    SubmoduleName = null,
                    ActionType = "Viewed dashboard",
                    ReferenceId = null,
                    Details = "Platform overview",
                    CreatedAt = DateTime.UtcNow,
                });
                await db.SaveChangesAsync().ConfigureAwait(false);
            }
        }
    }
}
