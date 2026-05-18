-- ========================================
-- DATABASE RESET - KEEP SUPERADMIN ONLY
-- ========================================
-- This script deletes ALL data except the superadmin account
-- Email: superadmin@posera.com
-- Role: superadmin
--
-- ⚠️ WARNING: This is IRREVERSIBLE!
-- ⚠️ Make sure you have a backup before running this!
--
-- Usage:
-- 1. Open SQL Server Management Studio (SSMS)
-- 2. Connect to your database
-- 3. Open this file
-- 4. Review the script
-- 5. Execute (F5)
-- ========================================

USE [YourDatabaseName]; -- ⚠️ CHANGE THIS to your actual database name
GO

BEGIN TRANSACTION;

BEGIN TRY
    PRINT '========================================';
    PRINT 'Starting Database Cleanup';
    PRINT 'Preserving: superadmin@posera.com';
    PRINT '========================================';
    PRINT '';

    -- 1. Delete leaf tables (no other tables depend on these)
    PRINT '[1/17] Deleting SaleItems...';
    DELETE FROM dbo.Sale_Items;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[2/17] Deleting Refunds...';
    DELETE FROM dbo.Refunds;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[3/17] Deleting PurchaseOrderItems...';
    DELETE FROM dbo.Purchase_Order_Items;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[4/17] Deleting InventoryMovements...';
    DELETE FROM dbo.Inventory_Movements;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 2. Delete tables that reference Sales, PurchaseOrders, etc.
    PRINT '[5/17] Deleting Sales...';
    DELETE FROM dbo.Sales;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[6/17] Deleting PurchaseOrders...';
    DELETE FROM dbo.Purchase_Orders;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[7/17] Deleting PermissionRequests...';
    DELETE FROM dbo.Permission_Requests;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[8/17] Deleting SupplierRequests...';
    DELETE FROM dbo.Supplier_Requests;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[9/17] Deleting PettyCashTransactions...';
    DELETE FROM dbo.Petty_Cash_Transactions;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[10/17] Deleting SupplierPayments...';
    DELETE FROM dbo.Supplier_Payments;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[11/17] Deleting Expenses...';
    DELETE FROM dbo.Expenses;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[12/17] Deleting CashSessions...';
    DELETE FROM dbo.Cash_Sessions;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[13/17] Deleting AuditLogs...';
    DELETE FROM dbo.Audit_Logs;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[14/17] Deleting AccountingTransactions...';
    DELETE FROM dbo.Accounting_Transactions;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 3. Delete Products and related
    PRINT '[15/17] Deleting Products...';
    DELETE FROM dbo.Products;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[16/17] Deleting Categories...';
    DELETE FROM dbo.Categories;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[17/17] Deleting Brands...';
    DELETE FROM dbo.Brands;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[18/17] Deleting Suppliers...';
    DELETE FROM dbo.Suppliers;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 4. Delete Subscriptions and company-related
    PRINT '[19/17] Deleting Subscriptions...';
    DELETE FROM dbo.Subscriptions;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[20/17] Deleting CompanySettings...';
    DELETE FROM dbo.Company_Settings;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    PRINT '[21/17] Deleting PettyCashFunds...';
    DELETE FROM dbo.Petty_Cash_Funds;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 5. Delete all users EXCEPT superadmin
    PRINT '[22/17] Deleting Users (except superadmin)...';
    DELETE FROM dbo.Users
    WHERE email != 'superadmin@posera.com' OR role != 'superadmin';
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 6. Delete all companies
    PRINT '[23/17] Deleting Companies...';
    DELETE FROM dbo.Companies;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 7. Delete all subscription plans
    PRINT '[24/17] Deleting SubscriptionPlans...';
    DELETE FROM dbo.Subscription_Plans;
    PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';

    -- 8. Delete password reset tokens (if table exists)
    IF OBJECT_ID('dbo.Password_Reset_Tokens', 'U') IS NOT NULL
    BEGIN
        PRINT '[25/17] Deleting Password Reset Tokens...';
        DELETE FROM dbo.Password_Reset_Tokens;
        PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';
    END

    -- 9. Delete login attempts (if table exists)
    IF OBJECT_ID('dbo.Login_Attempts', 'U') IS NOT NULL
    BEGIN
        PRINT '[26/17] Deleting Login Attempts...';
        DELETE FROM dbo.Login_Attempts;
        PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';
    END

    -- 10. Delete accounting records (if table exists)
    IF OBJECT_ID('dbo.AccountingRecords', 'U') IS NOT NULL
    BEGIN
        PRINT '[27/17] Deleting Accounting Records...';
        DELETE FROM dbo.AccountingRecords;
        PRINT '  ✓ Deleted ' + CAST(@@ROWCOUNT AS VARCHAR) + ' rows';
    END

    PRINT '';
    PRINT '========================================';
    PRINT 'Verifying Superadmin Account...';
    PRINT '========================================';

    -- Verify superadmin still exists
    IF EXISTS (SELECT 1 FROM dbo.Users WHERE email = 'superadmin@posera.com' AND role = 'superadmin')
    BEGIN
        PRINT '✅ Superadmin account preserved';
        
        SELECT 
            user_id AS UserId,
            full_name AS FullName,
            email AS Email,
            role AS Role,
            is_active AS IsActive,
            company_id AS CompanyId
        FROM dbo.Users
        WHERE email = 'superadmin@posera.com';
    END
    ELSE
    BEGIN
        PRINT '❌ ERROR: Superadmin account not found!';
        ROLLBACK TRANSACTION;
        RETURN;
    END

    PRINT '';
    PRINT '========================================';
    PRINT 'Database Statistics';
    PRINT '========================================';

    -- Show remaining data
    DECLARE @UserCount INT = (SELECT COUNT(*) FROM dbo.Users);
    DECLARE @CompanyCount INT = (SELECT COUNT(*) FROM dbo.Companies);
    DECLARE @ProductCount INT = (SELECT COUNT(*) FROM dbo.Products);
    DECLARE @SaleCount INT = (SELECT COUNT(*) FROM dbo.Sales);

    PRINT 'Users: ' + CAST(@UserCount AS VARCHAR) + ' (should be 1)';
    PRINT 'Companies: ' + CAST(@CompanyCount AS VARCHAR) + ' (should be 0)';
    PRINT 'Products: ' + CAST(@ProductCount AS VARCHAR) + ' (should be 0)';
    PRINT 'Sales: ' + CAST(@SaleCount AS VARCHAR) + ' (should be 0)';

    PRINT '';
    PRINT '========================================';
    PRINT 'Cleanup Complete!';
    PRINT '========================================';
    PRINT '';
    PRINT 'Database now contains:';
    PRINT '  ✅ Superadmin account only';
    PRINT '  ❌ All other data deleted';
    PRINT '';
    PRINT 'Next steps:';
    PRINT '  1. Login as superadmin@posera.com';
    PRINT '  2. Create new companies';
    PRINT '  3. Add new users';
    PRINT '  4. Set up fresh data';
    PRINT '';

    -- Commit the transaction
    COMMIT TRANSACTION;
    PRINT '✅ Transaction committed successfully';

END TRY
BEGIN CATCH
    -- Rollback on error
    IF @@TRANCOUNT > 0
    BEGIN
        ROLLBACK TRANSACTION;
        PRINT '';
        PRINT '❌ ERROR: Transaction rolled back';
        PRINT 'Error Message: ' + ERROR_MESSAGE();
        PRINT 'Error Line: ' + CAST(ERROR_LINE() AS VARCHAR);
    END
END CATCH;

GO
