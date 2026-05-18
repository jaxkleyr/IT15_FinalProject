IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Companies] (
        [company_id] int NOT NULL IDENTITY,
        [company_name] nvarchar(50) NOT NULL,
        [address] nvarchar(100) NOT NULL,
        [contact_email] nvarchar(80) NOT NULL,
        [contact_number] nvarchar(11) NOT NULL,
        [logo_url] nvarchar(255) NULL,
        [status] nvarchar(20) NOT NULL DEFAULT N'trial',
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Companie__3E2672358B819F81] PRIMARY KEY ([company_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Subscription_Plans] (
        [plan_id] int NOT NULL IDENTITY,
        [plan_name] nvarchar(30) NOT NULL,
        [price] decimal(7,2) NOT NULL,
        [duration_days] int NOT NULL,
        [enabled_modules] nvarchar(255) NULL,
        [is_active] bit NOT NULL DEFAULT CAST(1 AS bit),
        CONSTRAINT [PK__Subscrip__BE9F8F1D0CC64F4F] PRIMARY KEY ([plan_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Accounting_Transactions] (
        [transaction_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [reference_type] nvarchar(20) NOT NULL,
        [reference_id] int NOT NULL,
        [amount] decimal(10,2) NOT NULL,
        [transaction_type] nvarchar(20) NOT NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Accounti__85C600AFE39D60BC] PRIMARY KEY ([transaction_id]),
        CONSTRAINT [FK__Accountin__compa__3D2915A8] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Brands] (
        [brand_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [brand_name] nvarchar(40) NOT NULL,
        [status] nvarchar(20) NOT NULL DEFAULT N'active',
        [created_at] datetime2 NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Brands__5E5A8E2743C24F14] PRIMARY KEY ([brand_id]),
        CONSTRAINT [FK__Brands__company___40058253] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Categories] (
        [category_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [category_name] nvarchar(40) NOT NULL,
        [description] nvarchar(500) NULL,
        [status] nvarchar(20) NOT NULL DEFAULT N'active',
        [created_at] datetime2 NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Categori__D54EE9B49739BC72] PRIMARY KEY ([category_id]),
        CONSTRAINT [FK__Categorie__compa__41EDCAC5] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Company_Settings] (
        [company_id] int NOT NULL,
        [tax_rate] decimal(5,2) NOT NULL,
        [receipt_footer] nvarchar(500) NULL,
        [currency] nvarchar(10) NOT NULL DEFAULT N'PHP',
        [timezone] nvarchar(40) NOT NULL DEFAULT N'Asia/Manila',
        [updated_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Company___3E2672353B0D8BE0] PRIMARY KEY ([company_id]),
        CONSTRAINT [FK_Settings_Company] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Petty_Cash_Fund] (
        [company_id] int NOT NULL,
        [current_balance] decimal(10,2) NOT NULL,
        [fund_ceiling] decimal(10,2) NOT NULL,
        [updated_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Petty_Ca__3E26723554CECB48] PRIMARY KEY ([company_id]),
        CONSTRAINT [FK__Petty_Cas__compa__498EEC8D] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Suppliers] (
        [supplier_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [supplier_name] nvarchar(60) NOT NULL,
        [contact_info] nvarchar(80) NOT NULL,
        [address] nvarchar(100) NOT NULL,
        [status] nvarchar(20) NOT NULL DEFAULT N'active',
        CONSTRAINT [PK__Supplier__6EE594E878858F47] PRIMARY KEY ([supplier_id]),
        CONSTRAINT [FK__Suppliers__compa__625A9A57] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Users] (
        [user_id] int NOT NULL IDENTITY,
        [company_id] int NULL,
        [full_name] nvarchar(60) NOT NULL,
        [email] nvarchar(80) NOT NULL,
        [contact_number] nvarchar(11) NOT NULL,
        [password_hash] nvarchar(255) NOT NULL,
        [role] nvarchar(30) NOT NULL,
        [is_active] bit NOT NULL DEFAULT CAST(1 AS bit),
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Users__B9BE370FD2254891] PRIMARY KEY ([user_id]),
        CONSTRAINT [FK_Users_Company] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE SET NULL
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Subscriptions] (
        [subscription_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [plan_id] int NOT NULL,
        [start_date] date NOT NULL,
        [end_date] date NOT NULL,
        [payment_method] nvarchar(20) NOT NULL,
        [status] nvarchar(20) NOT NULL,
        CONSTRAINT [PK__Subscrip__863A7EC12C5B4C69] PRIMARY KEY ([subscription_id]),
        CONSTRAINT [FK__Subscript__compa__5AB9788F] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE,
        CONSTRAINT [FK__Subscript__plan___5BAD9CC8] FOREIGN KEY ([plan_id]) REFERENCES [Subscription_Plans] ([plan_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Products] (
        [product_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [category_id] int NOT NULL,
        [brand_id] int NOT NULL,
        [product_name] nvarchar(50) NOT NULL,
        [cost_price] decimal(7,2) NOT NULL,
        [selling_price] decimal(7,2) NOT NULL,
        [expiry_date] date NULL,
        [current_stock] int NOT NULL,
        [min_level] int NOT NULL,
        [status] nvarchar(20) NOT NULL DEFAULT N'active',
        [image_url] nvarchar(255) NULL,
        CONSTRAINT [PK__Products__47027DF5066BBAD4] PRIMARY KEY ([product_id]),
        CONSTRAINT [FK__Products__brand___4F47C5E3] FOREIGN KEY ([brand_id]) REFERENCES [Brands] ([brand_id]),
        CONSTRAINT [FK__Products__catego__4E53A1AA] FOREIGN KEY ([category_id]) REFERENCES [Categories] ([category_id]),
        CONSTRAINT [FK__Products__compan__4D5F7D71] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Audit_Logs] (
        [audit_log_id] int NOT NULL IDENTITY,
        [user_id] int NOT NULL,
        [company_id] int NULL,
        [module_name] nvarchar(40) NOT NULL,
        [submodule_name] nvarchar(40) NULL,
        [action_type] nvarchar(20) NOT NULL,
        [reference_id] int NULL,
        [details] nvarchar(max) NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Audit_Lo__6031F9F8A9E202DF] PRIMARY KEY ([audit_log_id]),
        CONSTRAINT [FK__Audit_Log__compa__3F115E1A] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Audit_Log__user___3E1D39E1] FOREIGN KEY ([user_id]) REFERENCES [Users] ([user_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Cash_Sessions] (
        [cash_session_id] int NOT NULL IDENTITY,
        [user_id] int NOT NULL,
        [opening_cash] decimal(10,2) NOT NULL,
        [closing_cash] decimal(10,2) NULL,
        [expected_closing] decimal(10,2) NULL,
        [variance] decimal(10,2) NULL,
        [opened_at] datetime2 NOT NULL DEFAULT ((getdate())),
        [closed_at] datetime2 NULL,
        [status] nvarchar(20) NOT NULL DEFAULT N'open',
        CONSTRAINT [PK__Cash_Ses__7CE54E243318E214] PRIMARY KEY ([cash_session_id]),
        CONSTRAINT [FK__Cash_Sess__user___40F9A68C] FOREIGN KEY ([user_id]) REFERENCES [Users] ([user_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Expenses] (
        [expense_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [expense_date] date NOT NULL,
        [category] nvarchar(40) NOT NULL,
        [description] nvarchar(255) NOT NULL,
        [amount] decimal(10,2) NOT NULL,
        [payment_method] nvarchar(20) NOT NULL,
        [receipt_attached] bit NOT NULL,
        [status] nvarchar(20) NOT NULL,
        [created_by] int NOT NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Expenses__404B6A6B86E37D88] PRIMARY KEY ([expense_id]),
        CONSTRAINT [FK__Expenses__compan__43D61337] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Expenses__create__44CA3770] FOREIGN KEY ([created_by]) REFERENCES [Users] ([user_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Permission_Requests] (
        [request_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [requested_by] int NOT NULL,
        [request_type] nvarchar(30) NOT NULL,
        [status] nvarchar(20) NOT NULL,
        [notes] nvarchar(max) NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Permissi__18D3B90F135802FB] PRIMARY KEY ([request_id]),
        CONSTRAINT [FK__Permissio__compa__47A6A41B] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Permissio__reque__489AC854] FOREIGN KEY ([requested_by]) REFERENCES [Users] ([user_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Petty_Cash_Transactions] (
        [petty_cash_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [transaction_date] date NOT NULL,
        [description] nvarchar(255) NOT NULL,
        [amount] decimal(10,2) NOT NULL,
        [type] nvarchar(20) NOT NULL,
        [requested_by] int NULL,
        [status] nvarchar(20) NOT NULL,
        [approved_by] int NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Petty_Ca__34DB23C656FE238B] PRIMARY KEY ([petty_cash_id]),
        CONSTRAINT [FK__Petty_Cas__appro__4C6B5938] FOREIGN KEY ([approved_by]) REFERENCES [Users] ([user_id]),
        CONSTRAINT [FK__Petty_Cas__compa__4A8310C6] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Petty_Cas__reque__4B7734FF] FOREIGN KEY ([requested_by]) REFERENCES [Users] ([user_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Purchase_Orders] (
        [purchase_order_id] int NOT NULL IDENTITY,
        [supplier_id] int NOT NULL,
        [company_id] int NOT NULL,
        [created_by] int NOT NULL,
        [total_amount] decimal(10,2) NOT NULL,
        [status] nvarchar(20) NOT NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Purchase__AFCA88E61894D611] PRIMARY KEY ([purchase_order_id]),
        CONSTRAINT [FK__Purchase___compa__531856C7] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Purchase___creat__540C7B00] FOREIGN KEY ([created_by]) REFERENCES [Users] ([user_id]),
        CONSTRAINT [FK__Purchase___suppl__5224328E] FOREIGN KEY ([supplier_id]) REFERENCES [Suppliers] ([supplier_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Sales] (
        [sale_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [cashier_id] int NOT NULL,
        [total_amount] decimal(10,2) NOT NULL,
        [payment_method] nvarchar(20) NOT NULL,
        [sale_date] datetime2 NOT NULL DEFAULT ((getdate())),
        [status] nvarchar(20) NOT NULL,
        CONSTRAINT [PK__Sales__E1EB00B236AFF293] PRIMARY KEY ([sale_id]),
        CONSTRAINT [FK__Sales__cashier_i__59C55456] FOREIGN KEY ([cashier_id]) REFERENCES [Users] ([user_id]),
        CONSTRAINT [FK__Sales__company_i__58D1301D] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Supplier_Requests] (
        [request_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [requested_by] int NOT NULL,
        [supplier_name] nvarchar(60) NOT NULL,
        [contact_info] nvarchar(80) NOT NULL,
        [address] nvarchar(100) NOT NULL,
        [reason] nvarchar(255) NOT NULL,
        [status] nvarchar(20) NOT NULL,
        [reviewed_by] int NULL,
        [reviewed_at] datetime2 NULL,
        [notes] nvarchar(255) NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Supplier__18D3B90FEFFA7928] PRIMARY KEY ([request_id]),
        CONSTRAINT [FK__Supplier___compa__5F7E2DAC] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Supplier___reque__607251E5] FOREIGN KEY ([requested_by]) REFERENCES [Users] ([user_id]),
        CONSTRAINT [FK__Supplier___revie__6166761E] FOREIGN KEY ([reviewed_by]) REFERENCES [Users] ([user_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Inventory_Movements] (
        [inventory_movement_id] int NOT NULL IDENTITY,
        [product_id] int NOT NULL,
        [quantity_change] int NOT NULL,
        [movement_type] nvarchar(20) NOT NULL,
        [reference_type] nvarchar(30) NULL,
        [reference_id] nvarchar(50) NULL,
        [created_by] int NOT NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Inventor__31F1B986B7306BF6] PRIMARY KEY ([inventory_movement_id]),
        CONSTRAINT [FK__Inventory__creat__46B27FE2] FOREIGN KEY ([created_by]) REFERENCES [Users] ([user_id]),
        CONSTRAINT [FK__Inventory__produ__45BE5BA9] FOREIGN KEY ([product_id]) REFERENCES [Products] ([product_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Purchase_Order_Items] (
        [po_item_id] int NOT NULL IDENTITY,
        [purchase_order_id] int NOT NULL,
        [product_id] int NOT NULL,
        [quantity] int NOT NULL,
        [unit_cost] decimal(10,2) NOT NULL,
        [line_total] decimal(10,2) NOT NULL,
        CONSTRAINT [PK__Purchase__E2A58305265E31BB] PRIMARY KEY ([po_item_id]),
        CONSTRAINT [FK__Purchase___produ__51300E55] FOREIGN KEY ([product_id]) REFERENCES [Products] ([product_id]),
        CONSTRAINT [FK__Purchase___purch__503BEA1C] FOREIGN KEY ([purchase_order_id]) REFERENCES [Purchase_Orders] ([purchase_order_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Supplier_Payments] (
        [supplier_payment_id] int NOT NULL IDENTITY,
        [company_id] int NOT NULL,
        [supplier_id] int NOT NULL,
        [purchase_order_id] int NOT NULL,
        [amount] decimal(10,2) NOT NULL,
        [payment_method] nvarchar(20) NOT NULL,
        [due_date] date NOT NULL,
        [payment_date] date NULL,
        [status] nvarchar(20) NOT NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Supplier__B6B47DA5E21D01CF] PRIMARY KEY ([supplier_payment_id]),
        CONSTRAINT [FK__Supplier___compa__5CA1C101] FOREIGN KEY ([company_id]) REFERENCES [Companies] ([company_id]),
        CONSTRAINT [FK__Supplier___purch__5E8A0973] FOREIGN KEY ([purchase_order_id]) REFERENCES [Purchase_Orders] ([purchase_order_id]),
        CONSTRAINT [FK__Supplier___suppl__5D95E53A] FOREIGN KEY ([supplier_id]) REFERENCES [Suppliers] ([supplier_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Refunds] (
        [refund_id] int NOT NULL IDENTITY,
        [sale_id] int NOT NULL,
        [amount] decimal(10,2) NOT NULL,
        [reason] nvarchar(150) NOT NULL,
        [status] nvarchar(20) NOT NULL,
        [approved_by] int NULL,
        [created_at] datetime2 NOT NULL DEFAULT ((getdate())),
        CONSTRAINT [PK__Refunds__897E9EA3723C4D66] PRIMARY KEY ([refund_id]),
        CONSTRAINT [FK__Refunds__approve__55F4C372] FOREIGN KEY ([approved_by]) REFERENCES [Users] ([user_id]),
        CONSTRAINT [FK__Refunds__sale_id__55009F39] FOREIGN KEY ([sale_id]) REFERENCES [Sales] ([sale_id])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE TABLE [Sale_Items] (
        [sale_item_id] int NOT NULL IDENTITY,
        [sale_id] int NOT NULL,
        [product_id] int NOT NULL,
        [quantity] int NOT NULL,
        [price] decimal(10,2) NOT NULL,
        CONSTRAINT [PK__Sale_Ite__B7BD2907B15C32B9] PRIMARY KEY ([sale_item_id]),
        CONSTRAINT [FK__Sale_Item__produ__57DD0BE4] FOREIGN KEY ([product_id]) REFERENCES [Products] ([product_id]),
        CONSTRAINT [FK__Sale_Item__sale___56E8E7AB] FOREIGN KEY ([sale_id]) REFERENCES [Sales] ([sale_id]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Accounting_Transactions_company_id] ON [Accounting_Transactions] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Audit_Logs_company_id] ON [Audit_Logs] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Audit_Logs_user_id] ON [Audit_Logs] ([user_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Brands_company_id] ON [Brands] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Cash_Sessions_user_id] ON [Cash_Sessions] ([user_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Categories_company_id] ON [Categories] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE UNIQUE INDEX [UQ__Companie__8262A9CF93AEE454] ON [Companies] ([contact_email]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Expenses_company_id] ON [Expenses] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Expenses_created_by] ON [Expenses] ([created_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Inventory_Movements_created_by] ON [Inventory_Movements] ([created_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Inventory_Movements_product_id] ON [Inventory_Movements] ([product_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Permission_Requests_company_id] ON [Permission_Requests] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Permission_Requests_requested_by] ON [Permission_Requests] ([requested_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Petty_Cash_Transactions_approved_by] ON [Petty_Cash_Transactions] ([approved_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Petty_Cash_Transactions_company_id] ON [Petty_Cash_Transactions] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Petty_Cash_Transactions_requested_by] ON [Petty_Cash_Transactions] ([requested_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Products_brand_id] ON [Products] ([brand_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Products_category_id] ON [Products] ([category_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Products_company_id] ON [Products] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Purchase_Order_Items_product_id] ON [Purchase_Order_Items] ([product_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Purchase_Order_Items_purchase_order_id] ON [Purchase_Order_Items] ([purchase_order_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Purchase_Orders_company_id] ON [Purchase_Orders] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Purchase_Orders_created_by] ON [Purchase_Orders] ([created_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Purchase_Orders_supplier_id] ON [Purchase_Orders] ([supplier_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Refunds_approved_by] ON [Refunds] ([approved_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Refunds_sale_id] ON [Refunds] ([sale_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Sale_Items_product_id] ON [Sale_Items] ([product_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Sale_Items_sale_id] ON [Sale_Items] ([sale_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Sales_cashier_id] ON [Sales] ([cashier_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Sales_company_id] ON [Sales] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE UNIQUE INDEX [UQ__Subscrip__BF5B8C43689DEF39] ON [Subscription_Plans] ([plan_name]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Subscriptions_company_id] ON [Subscriptions] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Subscriptions_plan_id] ON [Subscriptions] ([plan_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Supplier_Payments_company_id] ON [Supplier_Payments] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Supplier_Payments_purchase_order_id] ON [Supplier_Payments] ([purchase_order_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Supplier_Payments_supplier_id] ON [Supplier_Payments] ([supplier_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Supplier_Requests_company_id] ON [Supplier_Requests] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Supplier_Requests_requested_by] ON [Supplier_Requests] ([requested_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Supplier_Requests_reviewed_by] ON [Supplier_Requests] ([reviewed_by]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Suppliers_company_id] ON [Suppliers] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE INDEX [IX_Users_company_id] ON [Users] ([company_id]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    CREATE UNIQUE INDEX [UQ__Users__AB6E6164D7DFD0DD] ON [Users] ([email]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307094924_AddCreatedAtToCategoriesAndBrands'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260307094924_AddCreatedAtToCategoriesAndBrands', N'8.0.11');
END;
GO

COMMIT;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307113221_AddReceivedAtToPurchaseOrders'
)
BEGIN
    ALTER TABLE [Purchase_Orders] ADD [received_at] datetime2 NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307113221_AddReceivedAtToPurchaseOrders'
)
BEGIN
    DECLARE @var0 sysname;
    SELECT @var0 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Categories]') AND [c].[name] = N'created_at');
    IF @var0 IS NOT NULL EXEC(N'ALTER TABLE [Categories] DROP CONSTRAINT [' + @var0 + '];');
    ALTER TABLE [Categories] ADD DEFAULT ((getutcdate())) FOR [created_at];
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307113221_AddReceivedAtToPurchaseOrders'
)
BEGIN
    DECLARE @var1 sysname;
    SELECT @var1 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Brands]') AND [c].[name] = N'created_at');
    IF @var1 IS NOT NULL EXEC(N'ALTER TABLE [Brands] DROP CONSTRAINT [' + @var1 + '];');
    ALTER TABLE [Brands] ADD DEFAULT ((getutcdate())) FOR [created_at];
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260307113221_AddReceivedAtToPurchaseOrders'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260307113221_AddReceivedAtToPurchaseOrders', N'8.0.11');
END;
GO

COMMIT;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    DECLARE @var2 sysname;
    SELECT @var2 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Suppliers]') AND [c].[name] = N'contact_info');
    IF @var2 IS NOT NULL EXEC(N'ALTER TABLE [Suppliers] DROP CONSTRAINT [' + @var2 + '];');
    ALTER TABLE [Suppliers] DROP COLUMN [contact_info];
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    DECLARE @var3 sysname;
    SELECT @var3 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Purchase_Orders]') AND [c].[name] = N'received_at');
    IF @var3 IS NOT NULL EXEC(N'ALTER TABLE [Purchase_Orders] DROP CONSTRAINT [' + @var3 + '];');
    ALTER TABLE [Purchase_Orders] DROP COLUMN [received_at];
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Users] ADD [ProfileImageUrl] nvarchar(max) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Suppliers] ADD [contact_number] nvarchar(30) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Suppliers] ADD [contact_person] nvarchar(100) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Suppliers] ADD [created_at] datetime2 NULL DEFAULT ((getutcdate()));
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Suppliers] ADD [email] nvarchar(100) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Petty_Cash_Transactions] ADD [receipt_url] nvarchar(500) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Expenses] ADD [receipt_url] nvarchar(500) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    DECLARE @var4 sysname;
    SELECT @var4 = [d].[name]
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Companies]') AND [c].[name] = N'address');
    IF @var4 IS NOT NULL EXEC(N'ALTER TABLE [Companies] DROP CONSTRAINT [' + @var4 + '];');
    ALTER TABLE [Companies] ALTER COLUMN [address] nvarchar(255) NOT NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Cash_Sessions] ADD [verified_at] datetime2 NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Cash_Sessions] ADD [verified_by_name] nvarchar(100) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Cash_Sessions] ADD [verified_status] nvarchar(20) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Accounting_Transactions] ADD [authorized_by] nvarchar(100) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Accounting_Transactions] ADD [description] nvarchar(500) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Accounting_Transactions] ADD [justification] nvarchar(1000) NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    ALTER TABLE [Accounting_Transactions] ADD [status] nvarchar(20) NOT NULL DEFAULT N'approved';
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260311122114_AddProfileImageUrlToUsers'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260311122114_AddProfileImageUrlToUsers', N'8.0.11');
END;
GO

COMMIT;
GO

