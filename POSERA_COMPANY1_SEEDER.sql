-- ============================================================================
-- POSÉRA: Company ID 1 — Standalone Data Seeder
-- ============================================================================
-- Copy-paste this entire script directly into SSMS and press F5.
-- It uses the EXISTING user accounts in Company 1 (by role lookup).
-- No new users are created — it grabs whoever already has each role.
-- ============================================================================
-- Password for any fallback demo users: Demo@123456
-- ============================================================================

SET NOCOUNT ON;
BEGIN TRANSACTION;
BEGIN TRY

DECLARE @DemoHash NVARCHAR(255) = '$2a$11$K8ZnA5XvY2QwT9mR3oL1CuJdP7bNfE4hGsIwMV0eTkxQpO6rSyHa.';
DECLARE @C1 INT = 1;

-- ============================================================================
-- CLEANUP: Remove previous seeded data for Company 1 (order matters for FKs)
-- ============================================================================
PRINT 'Cleaning up existing Company 1 seeded data...';

DELETE FROM Audit_Logs WHERE company_id = @C1;
DELETE FROM Supplier_Requests WHERE company_id = @C1;
DELETE FROM Permission_Requests WHERE company_id = @C1;
DELETE FROM Accounting_Transactions WHERE company_id = @C1;
DELETE FROM Petty_Cash_Transactions WHERE company_id = @C1;
DELETE FROM Petty_Cash_Fund WHERE company_id = @C1;
DELETE FROM Expenses WHERE company_id = @C1;
DELETE FROM Inventory_Movements WHERE product_id IN (SELECT product_id FROM Products WHERE company_id = @C1);
DELETE FROM Refunds WHERE sale_id IN (SELECT sale_id FROM Sales WHERE company_id = @C1);
DELETE FROM Sale_Items WHERE sale_id IN (SELECT sale_id FROM Sales WHERE company_id = @C1);
-- Also delete any sale items that reference Company 1 products (from any sale)
DELETE FROM Sale_Items WHERE product_id IN (SELECT product_id FROM Products WHERE company_id = @C1);
DELETE FROM Sales WHERE company_id = @C1;
DELETE FROM Cash_Sessions WHERE user_id IN (SELECT user_id FROM Users WHERE company_id = @C1);
DELETE FROM Supplier_Payments WHERE company_id = @C1;
DELETE FROM Purchase_Order_Items WHERE purchase_order_id IN (SELECT purchase_order_id FROM Purchase_Orders WHERE company_id = @C1);
-- Also delete any PO items that reference Company 1 products
DELETE FROM Purchase_Order_Items WHERE product_id IN (SELECT product_id FROM Products WHERE company_id = @C1);
DELETE FROM Purchase_Orders WHERE company_id = @C1;
DELETE FROM Products WHERE company_id = @C1;
DELETE FROM Suppliers WHERE company_id = @C1;
DELETE FROM Brands WHERE company_id = @C1;
DELETE FROM Categories WHERE company_id = @C1;

PRINT 'Cleanup complete. Inserting fresh data...';
PRINT '';

-- ============================================================================
-- GRAB EXISTING USERS BY ROLE (uses whatever accounts already exist)
-- ============================================================================
DECLARE @C1Owner INT    = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'owner');
DECLARE @C1Manager INT  = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'manager');
DECLARE @C1Cashier1 INT = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'cashier' ORDER BY user_id ASC);
DECLARE @C1Cashier2 INT = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'cashier' ORDER BY user_id DESC);
DECLARE @C1Acct INT     = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'accounting');

-- Fallback: if a role is missing, use the owner for that role
IF @C1Manager IS NULL SET @C1Manager = @C1Owner;
IF @C1Cashier1 IS NULL SET @C1Cashier1 = @C1Owner;
IF @C1Cashier2 IS NULL SET @C1Cashier2 = @C1Cashier1;
IF @C1Acct IS NULL SET @C1Acct = @C1Owner;

-- Validate that at least the owner exists
IF @C1Owner IS NULL
BEGIN
    RAISERROR('No owner user found for company_id = 1. Please create at least one user first.', 16, 1);
    RETURN;
END

-- Get full names and emails for all roles
DECLARE @OwnerName NVARCHAR(200)    = (SELECT TOP 1 full_name FROM Users WHERE user_id = @C1Owner);
DECLARE @OwnerEmail NVARCHAR(200)   = (SELECT TOP 1 email FROM Users WHERE user_id = @C1Owner);
DECLARE @ManagerName NVARCHAR(200)  = (SELECT TOP 1 full_name FROM Users WHERE user_id = @C1Manager);
DECLARE @ManagerEmail NVARCHAR(200) = (SELECT TOP 1 email FROM Users WHERE user_id = @C1Manager);
DECLARE @Cashier1Name NVARCHAR(200) = (SELECT TOP 1 full_name FROM Users WHERE user_id = @C1Cashier1);
DECLARE @Cashier1Email NVARCHAR(200)= (SELECT TOP 1 email FROM Users WHERE user_id = @C1Cashier1);
DECLARE @Cashier2Name NVARCHAR(200) = (SELECT TOP 1 full_name FROM Users WHERE user_id = @C1Cashier2);
DECLARE @Cashier2Email NVARCHAR(200)= (SELECT TOP 1 email FROM Users WHERE user_id = @C1Cashier2);
DECLARE @AcctName NVARCHAR(200)     = (SELECT TOP 1 full_name FROM Users WHERE user_id = @C1Acct);
DECLARE @AcctEmail NVARCHAR(200)    = (SELECT TOP 1 email FROM Users WHERE user_id = @C1Acct);

PRINT '=========================================================';
PRINT 'Using existing Company 1 accounts:';
PRINT '=========================================================';
PRINT '  Owner:      ' + ISNULL(@OwnerName, 'N/A') + ' (' + ISNULL(@OwnerEmail, 'N/A') + ')  [user_id=' + CAST(@C1Owner AS NVARCHAR(10)) + ']';
PRINT '  Manager:    ' + ISNULL(@ManagerName, 'N/A') + ' (' + ISNULL(@ManagerEmail, 'N/A') + ')  [user_id=' + CAST(@C1Manager AS NVARCHAR(10)) + ']';
PRINT '  Cashier 1:  ' + ISNULL(@Cashier1Name, 'N/A') + ' (' + ISNULL(@Cashier1Email, 'N/A') + ')  [user_id=' + CAST(@C1Cashier1 AS NVARCHAR(10)) + ']';
PRINT '  Cashier 2:  ' + ISNULL(@Cashier2Name, 'N/A') + ' (' + ISNULL(@Cashier2Email, 'N/A') + ')  [user_id=' + CAST(@C1Cashier2 AS NVARCHAR(10)) + ']';
PRINT '  Accounting: ' + ISNULL(@AcctName, 'N/A') + ' (' + ISNULL(@AcctEmail, 'N/A') + ')  [user_id=' + CAST(@C1Acct AS NVARCHAR(10)) + ']';
PRINT '========================================================='
PRINT '';

-- ============================================================================
-- COMPANY SETTINGS (if not already present)
-- ============================================================================
IF NOT EXISTS (SELECT 1 FROM Company_Settings WHERE company_id = @C1)
INSERT INTO Company_Settings (company_id, tax_rate, receipt_footer, currency, timezone, updated_at)
VALUES (@C1, 12.00, 'Thank you for shopping with us! Your beauty, our priority.', 'PHP', 'Asia/Manila', GETDATE());

-- ============================================================================
-- SUBSCRIPTIONS (Free trial used → upgraded to Enterprise)
-- ============================================================================
DECLARE @PlanFree INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'FREE' OR (price = 0 AND is_active = 1));
DECLARE @PlanEnterprise INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'Enterprise');

IF NOT EXISTS (SELECT 1 FROM Subscriptions WHERE company_id = @C1)
BEGIN
    -- Historical FREE trial (already expired/used)
    IF @PlanFree IS NOT NULL
    INSERT INTO Subscriptions (company_id, plan_id, start_date, end_date, payment_method, status)
    VALUES (@C1, @PlanFree, '2025-12-15', '2025-12-29', 'trial', 'inactive');

    -- Current active Enterprise plan
    IF @PlanEnterprise IS NOT NULL
    INSERT INTO Subscriptions (company_id, plan_id, start_date, end_date, payment_method, status)
    VALUES (@C1, @PlanEnterprise, '2026-01-01', '2026-12-31', 'paypal', 'active');
END

-- ============================================================================
-- CATEGORIES (10 Beauty & Cosmetics Categories)
-- ============================================================================
INSERT INTO Categories (company_id, category_name, description, status, created_at) VALUES
(@C1, 'Lip Makeup', 'Lipsticks, lip tints, lip glosses, and lip liners', 'active', '2026-01-01'),
(@C1, 'Face Base & Foundation', 'Foundations, concealers, primers, and setting powders', 'active', '2026-01-01'),
(@C1, 'Eye Cosmetics', 'Eyeshadow, eyeliners, mascaras, and brow products', 'active', '2026-01-01'),
(@C1, 'Skincare Essentials', 'Moisturizers, serums, toners, cleansers, and sunscreens', 'active', '2026-01-01'),
(@C1, 'Cheek Products', 'Blush, contour, bronzer, and highlighter', 'active', '2026-01-01'),
(@C1, 'Hair & Scalp Care', 'Shampoos, conditioners, treatments, and styling', 'active', '2026-01-01'),
(@C1, 'Nail Polish & Care', 'Nail lacquers, gel polish, nail tools, and treatments', 'active', '2026-01-01'),
(@C1, 'Perfume & Body Mist', 'Perfumes, body sprays, and scented products', 'active', '2026-01-01'),
(@C1, 'Bath & Body', 'Lotions, body wash, scrubs, and deodorants', 'active', '2026-01-01'),
(@C1, 'Beauty Accessories', 'Brushes, sponges, mirrors, and makeup organizers', 'active', '2026-01-01');

DECLARE @C1CatLip INT   = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Lip Makeup');
DECLARE @C1CatFace INT  = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Face Base & Foundation');
DECLARE @C1CatEye INT   = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Eye Cosmetics');
DECLARE @C1CatSkin INT  = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Skincare Essentials');
DECLARE @C1CatCheek INT = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Cheek Products');
DECLARE @C1CatHair INT  = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Hair & Scalp Care');
DECLARE @C1CatNail INT  = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Nail Polish & Care');
DECLARE @C1CatPerf INT  = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Perfume & Body Mist');
DECLARE @C1CatBody INT  = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Bath & Body');
DECLARE @C1CatAcc INT   = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @C1 AND category_name = 'Beauty Accessories');

-- ============================================================================
-- BRANDS (18 Beauty Brands)
-- ============================================================================
INSERT INTO Brands (company_id, brand_name, status, created_at) VALUES
(@C1, 'Maybelline', 'active', '2026-01-01'),
(@C1, 'L''Oréal Paris', 'active', '2026-01-01'),
(@C1, 'MAC Cosmetics', 'active', '2026-01-01'),
(@C1, 'Revlon', 'active', '2026-01-01'),
(@C1, 'NYX Professional', 'active', '2026-01-01'),
(@C1, 'The Ordinary', 'active', '2026-01-01'),
(@C1, 'Cetaphil', 'active', '2026-01-01'),
(@C1, 'Neutrogena', 'active', '2026-01-01'),
(@C1, 'Olay', 'active', '2026-01-01'),
(@C1, 'Dove', 'active', '2026-01-01'),
(@C1, 'Pantene', 'active', '2026-01-01'),
(@C1, 'OPI', 'active', '2026-01-01'),
(@C1, 'Bath & Body Works', 'active', '2026-01-01'),
(@C1, 'Nivea', 'active', '2026-01-01'),
(@C1, 'Fenty Beauty', 'active', '2026-01-01'),
(@C1, 'Happy Skin', 'active', '2026-01-01'),
(@C1, 'Colourette', 'active', '2026-01-01'),
(@C1, 'Benefit Cosmetics', 'active', '2026-01-01');

DECLARE @C1BrMaybelline INT = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Maybelline');
DECLARE @C1BrLoreal INT     = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'L''Oréal Paris');
DECLARE @C1BrMAC INT        = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'MAC Cosmetics');
DECLARE @C1BrRevlon INT     = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Revlon');
DECLARE @C1BrNYX INT        = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'NYX Professional');
DECLARE @C1BrOrdinary INT   = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'The Ordinary');
DECLARE @C1BrCetaphil INT   = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Cetaphil');
DECLARE @C1BrNeutrogena INT = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Neutrogena');
DECLARE @C1BrOlay INT       = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Olay');
DECLARE @C1BrDove INT       = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Dove');
DECLARE @C1BrPantene INT    = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Pantene');
DECLARE @C1BrOPI INT        = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'OPI');
DECLARE @C1BrBBW INT        = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Bath & Body Works');
DECLARE @C1BrNivea INT      = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Nivea');
DECLARE @C1BrFenty INT      = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Fenty Beauty');
DECLARE @C1BrHappySkin INT  = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Happy Skin');
DECLARE @C1BrColourette INT = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Colourette');
DECLARE @C1BrBenefit INT    = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @C1 AND brand_name = 'Benefit Cosmetics');

-- ============================================================================
-- SUPPLIERS (8 Philippine Beauty Distributors)
-- ============================================================================
INSERT INTO Suppliers (company_id, supplier_name, contact_person, email, contact_number, address, status, created_at) VALUES
(@C1, 'BeautyBox Distribution PH', 'Anna Liza Mercado', 'orders@beautyboxph.com', '09190002001', '5F Robinsons Cybergate, Mandaluyong', 'active', '2026-01-01'),
(@C1, 'Cosmetics Hub Manila', 'Rico Dela Rosa', 'supply@cosmeticshub.ph', '09190002002', '88 Gil Puyat Ave., Makati City', 'active', '2026-01-01'),
(@C1, 'Glamour Supply Corp.', 'Maricel Tan', 'sales@glamoursupply.ph', '09190002003', '12 Pedro Gil St., Manila', 'active', '2026-01-02'),
(@C1, 'SkinFirst Wholesale', 'Dr. Lina Ong', 'wholesale@skinfirst.ph', '09190002004', '22 Katipunan Ave., QC', 'active', '2026-01-02'),
(@C1, 'NailArt Distributors', 'Jenny Lim', 'info@nailartdist.ph', '09190002005', '34 Timog Ave., QC', 'active', '2026-01-03'),
(@C1, 'Fresh Scents Trading', 'Marco Reyes', 'purchasing@freshscents.ph', '09190002006', '56 EDSA Central, Mandaluyong', 'active', '2026-01-03'),
(@C1, 'Hair Essentials PH', 'Lisa Gutierrez', 'supply@hairessentials.ph', '09190002007', '78 Shaw Blvd., Pasig City', 'active', '2026-01-04'),
(@C1, 'Premium Beauty Imports', 'David Chen', 'orders@premiumbeauty.ph', '09190002008', '10F BGC Corporate Center, Taguig', 'active', '2026-01-04');

DECLARE @C1Sup1 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'BeautyBox Distribution PH');
DECLARE @C1Sup2 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'Cosmetics Hub Manila');
DECLARE @C1Sup3 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'Glamour Supply Corp.');
DECLARE @C1Sup4 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'SkinFirst Wholesale');
DECLARE @C1Sup5 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'NailArt Distributors');
DECLARE @C1Sup6 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'Fresh Scents Trading');
DECLARE @C1Sup7 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'Hair Essentials PH');
DECLARE @C1Sup8 INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @C1 AND supplier_name = 'Premium Beauty Imports');

-- ============================================================================
-- PRODUCTS (35 Beauty & Cosmetics Products)
-- ============================================================================
INSERT INTO Products (company_id, category_id, brand_id, product_name, cost_price, selling_price, expiry_date, current_stock, min_level, status, image_url) VALUES
-- Lip Makeup (6)
(@C1, @C1CatLip, @C1BrMaybelline, 'SuperStay Vinyl Ink Liquid Lip', 290.00, 499.00, '2027-06-30', 75, 15, 'active', NULL),
(@C1, @C1CatLip, @C1BrMAC, 'MAC Matte Lipstick Velvet Teddy', 620.00, 1350.00, '2027-12-31', 35, 8, 'active', NULL),
(@C1, @C1CatLip, @C1BrColourette, 'Colourette Colourtint Fresh', 130.00, 249.00, '2027-08-31', 90, 20, 'active', NULL),
(@C1, @C1CatLip, @C1BrHappySkin, 'Happy Skin Kissproof Matte', 200.00, 399.00, '2027-09-30', 60, 12, 'active', NULL),
(@C1, @C1CatLip, @C1BrNYX, 'NYX Lip Lingerie Push-Up', 220.00, 399.00, '2027-07-31', 55, 10, 'active', NULL),
(@C1, @C1CatLip, @C1BrFenty, 'Fenty Icon Refillable Lipstick', 500.00, 1100.00, '2027-11-30', 25, 5, 'active', NULL),
-- Face Base & Foundation (5)
(@C1, @C1CatFace, @C1BrMaybelline, 'Fit Me Matte Foundation 220', 280.00, 499.00, '2027-07-31', 80, 15, 'active', NULL),
(@C1, @C1CatFace, @C1BrLoreal, 'L''Oréal Infallible 24H Fresh', 380.00, 749.00, '2027-10-31', 50, 10, 'active', NULL),
(@C1, @C1CatFace, @C1BrFenty, 'Fenty Eaze Drop Skin Tint', 650.00, 1950.00, '2027-12-31', 20, 5, 'active', NULL),
(@C1, @C1CatFace, @C1BrMaybelline, 'Fit Me Loose Setting Powder', 200.00, 399.00, '2028-01-31', 65, 12, 'active', NULL),
(@C1, @C1CatFace, @C1BrRevlon, 'Revlon ColorStay Foundation', 320.00, 599.00, '2027-09-30', 45, 10, 'active', NULL),
-- Eye Cosmetics (4)
(@C1, @C1CatEye, @C1BrMaybelline, 'Hyper Sharp Liner Black', 180.00, 349.00, '2027-06-30', 95, 20, 'active', NULL),
(@C1, @C1CatEye, @C1BrMaybelline, 'Sky High Waterproof Mascara', 240.00, 449.00, '2027-08-31', 70, 15, 'active', NULL),
(@C1, @C1CatEye, @C1BrBenefit, 'Benefit Goof Proof Brow Pencil', 380.00, 1050.00, '2027-10-31', 30, 8, 'active', NULL),
(@C1, @C1CatEye, @C1BrNYX, 'NYX Ultimate Shadow Palette', 450.00, 850.00, '2028-03-31', 25, 5, 'active', NULL),
-- Skincare Essentials (5)
(@C1, @C1CatSkin, @C1BrOrdinary, 'Niacinamide 10% + Zinc 1%', 170.00, 370.00, '2027-08-31', 110, 20, 'active', NULL),
(@C1, @C1CatSkin, @C1BrCetaphil, 'Cetaphil Daily Facial Cleanser', 260.00, 499.00, '2028-01-31', 85, 15, 'active', NULL),
(@C1, @C1CatSkin, @C1BrNeutrogena, 'Hydro Boost Gel Cream', 320.00, 699.00, '2027-12-31', 60, 12, 'active', NULL),
(@C1, @C1CatSkin, @C1BrOlay, 'Olay Total Effects 7-in-1', 380.00, 899.00, '2027-11-30', 40, 8, 'active', NULL),
(@C1, @C1CatSkin, @C1BrOrdinary, 'AHA 30% + BHA 2% Peeling', 220.00, 450.00, '2027-09-30', 55, 10, 'active', NULL),
-- Cheek Products (3)
(@C1, @C1CatCheek, @C1BrColourette, 'Colourette Colourtint Cheek', 130.00, 249.00, '2027-10-31', 80, 15, 'active', NULL),
(@C1, @C1CatCheek, @C1BrBenefit, 'Benefit GALifornia Blush', 480.00, 1550.00, '2028-01-31', 18, 5, 'active', NULL),
(@C1, @C1CatCheek, @C1BrFenty, 'Fenty Sun Stalk''r Bronzer', 520.00, 1350.00, '2027-12-31', 15, 5, 'active', NULL),
-- Hair & Scalp Care (3)
(@C1, @C1CatHair, @C1BrPantene, 'Pantene Miracles Shampoo 300ml', 200.00, 389.00, '2028-06-30', 70, 15, 'active', NULL),
(@C1, @C1CatHair, @C1BrDove, 'Dove Intensive Repair Shampoo', 170.00, 329.00, '2028-05-31', 65, 15, 'active', NULL),
(@C1, @C1CatHair, @C1BrLoreal, 'L''Oréal Elseve Total Repair 5', 250.00, 499.00, '2028-03-31', 40, 10, 'active', NULL),
-- Nail Polish & Care (2)
(@C1, @C1CatNail, @C1BrOPI, 'OPI Nail Lacquer Pink Flamenco', 260.00, 599.00, '2028-12-31', 50, 10, 'active', NULL),
(@C1, @C1CatNail, @C1BrRevlon, 'Revlon ColorStay Gel Envy', 140.00, 279.00, '2028-06-30', 60, 12, 'active', NULL),
-- Perfume & Body Mist (2)
(@C1, @C1CatPerf, @C1BrBBW, 'A Thousand Wishes Fine Mist', 350.00, 799.00, '2028-06-30', 40, 8, 'active', NULL),
(@C1, @C1CatPerf, @C1BrBBW, 'Champagne Toast Body Mist', 350.00, 799.00, '2028-12-31', 45, 10, 'active', NULL),
-- Bath & Body (3)
(@C1, @C1CatBody, @C1BrNivea, 'Nivea Body Lotion UV Extra White', 190.00, 369.00, '2028-03-31', 90, 20, 'active', NULL),
(@C1, @C1CatBody, @C1BrDove, 'Dove Beauty Bar Soap 6-pack', 180.00, 349.00, '2028-04-30', 80, 15, 'active', NULL),
(@C1, @C1CatBody, @C1BrNivea, 'Nivea Men Cool Kick Deo Spray', 130.00, 249.00, '2028-02-28', 55, 10, 'active', NULL),
-- Beauty Accessories (2)
(@C1, @C1CatAcc, @C1BrNYX, 'NYX Matte Finish Setting Spray', 250.00, 499.00, '2027-10-31', 45, 10, 'active', NULL),
(@C1, @C1CatAcc, @C1BrBenefit, 'Benefit Brow Setter Clear Gel', 350.00, 950.00, '2028-02-28', 20, 5, 'active', NULL);

-- Grab product IDs
DECLARE @C1P1 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'SuperStay Vinyl Ink Liquid Lip');
DECLARE @C1P2 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'MAC Matte Lipstick Velvet Teddy');
DECLARE @C1P3 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Colourette Colourtint Fresh');
DECLARE @C1P4 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Happy Skin Kissproof Matte');
DECLARE @C1P5 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'NYX Lip Lingerie Push-Up');
DECLARE @C1P6 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Fenty Icon Refillable Lipstick');
DECLARE @C1P7 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Fit Me Matte Foundation 220');
DECLARE @C1P8 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'L''Oréal Infallible 24H Fresh');
DECLARE @C1P9 INT  = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Fenty Eaze Drop Skin Tint');
DECLARE @C1P10 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Fit Me Loose Setting Powder');
DECLARE @C1P11 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Hyper Sharp Liner Black');
DECLARE @C1P12 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Sky High Waterproof Mascara');
DECLARE @C1P13 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Benefit Goof Proof Brow Pencil');
DECLARE @C1P14 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'NYX Ultimate Shadow Palette');
DECLARE @C1P15 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Niacinamide 10% + Zinc 1%');
DECLARE @C1P16 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Cetaphil Daily Facial Cleanser');
DECLARE @C1P17 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Hydro Boost Gel Cream');
DECLARE @C1P18 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Olay Total Effects 7-in-1');
DECLARE @C1P19 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'AHA 30% + BHA 2% Peeling');
DECLARE @C1P20 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Colourette Colourtint Cheek');
DECLARE @C1P21 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Benefit GALifornia Blush');
DECLARE @C1P22 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Pantene Miracles Shampoo 300ml');
DECLARE @C1P23 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Dove Intensive Repair Shampoo');
DECLARE @C1P24 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'OPI Nail Lacquer Pink Flamenco');
DECLARE @C1P25 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'A Thousand Wishes Fine Mist');
DECLARE @C1P26 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Champagne Toast Body Mist');
DECLARE @C1P27 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Nivea Body Lotion UV Extra White');
DECLARE @C1P28 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Dove Beauty Bar Soap 6-pack');
DECLARE @C1P29 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Nivea Men Cool Kick Deo Spray');
DECLARE @C1P30 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'NYX Matte Finish Setting Spray');
DECLARE @C1P31 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Revlon ColorStay Foundation');
DECLARE @C1P32 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Revlon ColorStay Gel Envy');
DECLARE @C1P33 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Fenty Sun Stalk''r Bronzer');
DECLARE @C1P34 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'L''Oréal Elseve Total Repair 5');
DECLARE @C1P35 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @C1 AND product_name = 'Benefit Brow Setter Clear Gel');

-- ============================================================================
-- PURCHASE ORDERS (8 orders)
-- ============================================================================
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup1, @C1, @C1Manager, 26100.00, 'received', '2026-01-05 09:00:00');
DECLARE @C1PO1 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup2, @C1, @C1Manager, 31900.00, 'received', '2026-01-08 10:30:00');
DECLARE @C1PO2 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup4, @C1, @C1Manager, 18700.00, 'received', '2026-01-12 09:00:00');
DECLARE @C1PO3 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup3, @C1, @C1Owner, 22400.00, 'received', '2026-01-15 11:00:00');
DECLARE @C1PO4 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup6, @C1, @C1Manager, 14000.00, 'received', '2026-01-20 09:15:00');
DECLARE @C1PO5 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup7, @C1, @C1Manager, 12400.00, 'received', '2026-01-25 14:00:00');
DECLARE @C1PO6 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup5, @C1, @C1Manager, 10400.00, 'pending', '2026-02-25 09:00:00');
DECLARE @C1PO7 INT = SCOPE_IDENTITY();

INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@C1Sup8, @C1, @C1Owner, 38500.00, 'cancelled', '2026-02-28 11:00:00');
DECLARE @C1PO8 INT = SCOPE_IDENTITY();

-- ============================================================================
-- PURCHASE ORDER ITEMS
-- ============================================================================
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO1, @C1P1, 40, 290.00, 11600.00),
(@C1PO1, @C1P3, 50, 130.00, 6500.00),
(@C1PO1, @C1P7, 30, 280.00, 8400.00);

INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO2, @C1P2, 15, 620.00, 9300.00),
(@C1PO2, @C1P8, 20, 380.00, 7600.00),
(@C1PO2, @C1P9, 10, 650.00, 6500.00),
(@C1PO2, @C1P6, 10, 500.00, 5000.00);

INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO3, @C1P15, 50, 170.00, 8500.00),
(@C1PO3, @C1P16, 30, 260.00, 7800.00);

INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO4, @C1P11, 40, 180.00, 7200.00),
(@C1PO4, @C1P12, 30, 240.00, 7200.00),
(@C1PO4, @C1P13, 15, 380.00, 5700.00);

INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO5, @C1P25, 20, 350.00, 7000.00),
(@C1PO5, @C1P26, 20, 350.00, 7000.00);

INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO6, @C1P22, 30, 200.00, 6000.00),
(@C1PO6, @C1P23, 30, 170.00, 5100.00);

INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@C1PO7, @C1P24, 20, 260.00, 5200.00),
(@C1PO7, @C1P32, 20, 140.00, 2800.00);

-- ============================================================================
-- SUPPLIER PAYMENTS
-- ============================================================================
INSERT INTO Supplier_Payments (company_id, supplier_id, purchase_order_id, amount, payment_method, due_date, payment_date, status, created_at) VALUES
(@C1, @C1Sup1, @C1PO1, 26100.00, 'bank_transfer', '2026-02-05', '2026-02-03', 'Paid', '2026-01-05'),
(@C1, @C1Sup2, @C1PO2, 31900.00, 'bank_transfer', '2026-02-08', '2026-02-06', 'Paid', '2026-01-08'),
(@C1, @C1Sup4, @C1PO3, 18700.00, 'check', '2026-02-12', '2026-02-10', 'Paid', '2026-01-12'),
(@C1, @C1Sup3, @C1PO4, 22400.00, 'bank_transfer', '2026-02-15', '2026-02-14', 'Paid', '2026-01-15'),
(@C1, @C1Sup6, @C1PO5, 14000.00, 'cash', '2026-02-20', '2026-02-18', 'Paid', '2026-01-20'),
(@C1, @C1Sup7, @C1PO6, 12400.00, 'bank_transfer', '2026-02-25', '2026-02-24', 'Paid', '2026-01-25'),
(@C1, @C1Sup5, @C1PO7, 10400.00, 'unassigned', '2026-03-25', NULL, 'Unpaid', '2026-02-25');

-- ============================================================================
-- CASH SESSIONS
-- ============================================================================
INSERT INTO Cash_Sessions (user_id, opening_cash, closing_cash, expected_closing, variance, opened_at, closed_at, status, verified_status, verified_by_name, verified_at) VALUES
(@C1Cashier1, 5000.00, 16890.00, 16890.00, 0.00, '2026-01-15 08:00:00', '2026-01-15 17:00:00', 'closed', 'verified', @ManagerName, '2026-01-15 17:15:00'),
(@C1Cashier2, 5000.00, 13450.00, 13450.00, 0.00, '2026-01-15 08:00:00', '2026-01-15 17:00:00', 'closed', 'verified', @ManagerName, '2026-01-15 17:20:00'),
(@C1Cashier1, 5000.00, 21200.00, 21280.00, -80.00, '2026-01-20 08:00:00', '2026-01-20 17:00:00', 'closed', 'verified', @ManagerName, '2026-01-20 17:10:00'),
(@C1Cashier2, 5000.00, 14670.00, 14670.00, 0.00, '2026-01-20 08:00:00', '2026-01-20 17:00:00', 'closed', NULL, NULL, NULL),
(@C1Cashier1, 5000.00, 25400.00, 25400.00, 0.00, '2026-02-14 08:00:00', '2026-02-14 17:00:00', 'closed', 'verified', @ManagerName, '2026-02-14 17:10:00'),
(@C1Cashier1, 5000.00, NULL, NULL, NULL, '2026-03-10 08:00:00', NULL, 'open', NULL, NULL, NULL);

-- Track current max sale_id so we can reference only the NEWLY inserted sales
DECLARE @SalesBefore INT = ISNULL((SELECT MAX(sale_id) FROM Sales), 0);

-- ============================================================================
-- SALES (33 transactions) — inserted as ONE batch so IDs are contiguous
-- ============================================================================
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
-- Week 1: Jan 15-17
(@C1, @C1Cashier1, 1747.00, 'CASH', '2026-01-15 09:15:00', 'completed'),
(@C1, @C1Cashier2, 2698.00, 'GCASH', '2026-01-15 10:00:00', 'completed'),
(@C1, @C1Cashier1, 3849.00, 'CARD', '2026-01-15 11:30:00', 'completed'),
(@C1, @C1Cashier2, 997.00, 'CASH', '2026-01-15 13:00:00', 'completed'),
(@C1, @C1Cashier1, 1598.00, 'GCASH', '2026-01-15 14:30:00', 'completed'),
(@C1, @C1Cashier1, 2348.00, 'CASH', '2026-01-16 09:00:00', 'completed'),
(@C1, @C1Cashier2, 4649.00, 'CARD', '2026-01-16 10:30:00', 'completed'),
(@C1, @C1Cashier1, 748.00, 'CASH', '2026-01-17 09:15:00', 'completed'),
-- Week 2: Jan 20-22
(@C1, @C1Cashier1, 3299.00, 'CARD', '2026-01-20 09:00:00', 'completed'),
(@C1, @C1Cashier2, 1498.00, 'CASH', '2026-01-20 10:15:00', 'completed'),
(@C1, @C1Cashier1, 5248.00, 'GCASH', '2026-01-20 11:30:00', 'completed'),
(@C1, @C1Cashier2, 1797.00, 'CASH', '2026-01-20 13:00:00', 'completed'),
(@C1, @C1Cashier1, 899.00, 'PAYMAYA', '2026-01-20 14:30:00', 'completed'),
(@C1, @C1Cashier1, 2447.00, 'CASH', '2026-01-22 09:00:00', 'completed'),
(@C1, @C1Cashier2, 3198.00, 'CARD', '2026-01-22 11:00:00', 'completed'),
-- Feb (Valentine's period)
(@C1, @C1Cashier1, 1847.00, 'CASH', '2026-02-01 09:00:00', 'completed'),
(@C1, @C1Cashier2, 2598.00, 'GCASH', '2026-02-01 10:30:00', 'completed'),
(@C1, @C1Cashier1, 4549.00, 'CARD', '2026-02-03 09:15:00', 'completed'),
(@C1, @C1Cashier2, 1398.00, 'CASH', '2026-02-05 10:00:00', 'completed'),
(@C1, @C1Cashier1, 6750.00, 'CARD', '2026-02-10 10:00:00', 'completed'),
(@C1, @C1Cashier2, 8200.00, 'GCASH', '2026-02-10 13:00:00', 'completed'),
(@C1, @C1Cashier1, 11500.00, 'CARD', '2026-02-14 10:00:00', 'completed'),
(@C1, @C1Cashier2, 9350.00, 'GCASH', '2026-02-14 13:30:00', 'completed'),
(@C1, @C1Cashier1, 5899.00, 'CARD', '2026-02-14 15:00:00', 'completed'),
-- March
(@C1, @C1Cashier1, 2797.00, 'CASH', '2026-03-01 09:00:00', 'completed'),
(@C1, @C1Cashier2, 1648.00, 'GCASH', '2026-03-02 10:00:00', 'completed'),
(@C1, @C1Cashier1, 3999.00, 'CARD', '2026-03-03 11:15:00', 'completed'),
(@C1, @C1Cashier2, 2098.00, 'CASH', '2026-03-05 09:30:00', 'completed'),
(@C1, @C1Cashier1, 4450.00, 'GCASH', '2026-03-06 10:00:00', 'completed'),
(@C1, @C1Cashier2, 1299.00, 'CASH', '2026-03-07 14:00:00', 'completed'),
(@C1, @C1Cashier1, 5680.00, 'CARD', '2026-03-08 10:30:00', 'completed'),
(@C1, @C1Cashier2, 3150.00, 'GCASH', '2026-03-09 11:00:00', 'completed'),
(@C1, @C1Cashier1, 2499.00, 'CASH', '2026-03-10 09:30:00', 'completed');

-- Get the actual first sale_id of the newly inserted batch
DECLARE @C1SaleFirst INT = (SELECT MIN(sale_id) FROM Sales WHERE company_id = @C1 AND sale_id > @SalesBefore);

-- ============================================================================
-- SALE ITEMS (90+ line items across 32 sales)
-- ============================================================================
-- Sale 1: Lip combo
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst, @C1P1, 2, 499.00),
(@C1SaleFirst, @C1P3, 3, 249.00);

-- Sale 2: Foundation + skincare
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+1, @C1P7, 1, 499.00),
(@C1SaleFirst+1, @C1P15, 2, 370.00),
(@C1SaleFirst+1, @C1P19, 1, 450.00),
(@C1SaleFirst+1, @C1P30, 1, 499.00);

-- Sale 3: Premium eye + foundation
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+2, @C1P9, 1, 1950.00),
(@C1SaleFirst+2, @C1P13, 1, 1050.00),
(@C1SaleFirst+2, @C1P12, 1, 449.00);

-- Sale 4: Quick essentials
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+3, @C1P3, 2, 249.00),
(@C1SaleFirst+3, @C1P1, 1, 499.00);

-- Sale 5: Skincare set
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+4, @C1P17, 1, 699.00),
(@C1SaleFirst+4, @C1P18, 1, 899.00);

-- Sale 6: Hair + body
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+5, @C1P22, 2, 389.00),
(@C1SaleFirst+5, @C1P27, 2, 369.00),
(@C1SaleFirst+5, @C1P28, 2, 349.00);

-- Sale 7: Premium lips + cheek (card)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+6, @C1P2, 1, 1350.00),
(@C1SaleFirst+6, @C1P6, 1, 1100.00),
(@C1SaleFirst+6, @C1P21, 1, 1550.00),
(@C1SaleFirst+6, @C1P4, 1, 399.00);

-- Sale 8: Quick lip purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+7, @C1P3, 3, 249.00);

-- Sale 9: Eye cosmetics combo
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+8, @C1P11, 2, 349.00),
(@C1SaleFirst+8, @C1P12, 2, 449.00),
(@C1SaleFirst+8, @C1P14, 1, 850.00),
(@C1SaleFirst+8, @C1P30, 1, 499.00);

-- Sale 10: Body care haul
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+9, @C1P27, 2, 369.00),
(@C1SaleFirst+9, @C1P29, 2, 249.00),
(@C1SaleFirst+9, @C1P28, 1, 349.00);

-- Sale 11: Premium skincare (GCash)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+10, @C1P18, 2, 899.00),
(@C1SaleFirst+10, @C1P17, 2, 699.00),
(@C1SaleFirst+10, @C1P16, 2, 499.00);

-- Sale 12: Lip tints
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+11, @C1P3, 3, 249.00),
(@C1SaleFirst+11, @C1P20, 3, 249.00),
(@C1SaleFirst+11, @C1P5, 1, 399.00);

-- Sale 13: Quick fragrance
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+12, @C1P25, 1, 799.00);

-- Sale 14: Makeup essentials
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+13, @C1P7, 2, 499.00),
(@C1SaleFirst+13, @C1P1, 1, 499.00),
(@C1SaleFirst+13, @C1P11, 1, 349.00),
(@C1SaleFirst+13, @C1P10, 2, 399.00);

-- Sale 15: Hair care + nail
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+14, @C1P22, 2, 389.00),
(@C1SaleFirst+14, @C1P34, 2, 499.00),
(@C1SaleFirst+14, @C1P24, 2, 599.00);

-- Sale 16: Quick daily
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+15, @C1P15, 2, 370.00),
(@C1SaleFirst+15, @C1P16, 1, 499.00),
(@C1SaleFirst+15, @C1P11, 1, 349.00);

-- Sale 17: GCash body mist + skincare
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+16, @C1P25, 1, 799.00),
(@C1SaleFirst+16, @C1P26, 1, 799.00),
(@C1SaleFirst+16, @C1P15, 1, 370.00),
(@C1SaleFirst+16, @C1P20, 1, 249.00);

-- Sale 18: Foundation + skincare
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+17, @C1P8, 1, 749.00),
(@C1SaleFirst+17, @C1P10, 1, 399.00),
(@C1SaleFirst+17, @C1P3, 1, 249.00);

-- Sale 19: Quick essentials
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+18, @C1P16, 1, 499.00),
(@C1SaleFirst+18, @C1P15, 1, 370.00),
(@C1SaleFirst+18, @C1P29, 1, 249.00),
(@C1SaleFirst+18, @C1P27, 1, 369.00);

-- Sale 20: V-Day premium (card)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+19, @C1P2, 2, 1350.00),
(@C1SaleFirst+19, @C1P6, 1, 1100.00),
(@C1SaleFirst+19, @C1P25, 2, 799.00),
(@C1SaleFirst+19, @C1P33, 1, 1350.00);

-- Sale 21: V-Day big GCash
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+20, @C1P9, 2, 1950.00),
(@C1SaleFirst+20, @C1P21, 1, 1550.00),
(@C1SaleFirst+20, @C1P35, 1, 950.00),
(@C1SaleFirst+20, @C1P13, 1, 1050.00);

-- Sale 22: V-Day mega card
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+21, @C1P2, 3, 1350.00),
(@C1SaleFirst+21, @C1P6, 3, 1100.00),
(@C1SaleFirst+21, @C1P26, 3, 799.00),
(@C1SaleFirst+21, @C1P33, 1, 1350.00);

-- Sale 23: V-Day GCash gifts
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+22, @C1P25, 3, 799.00),
(@C1SaleFirst+22, @C1P26, 3, 799.00),
(@C1SaleFirst+22, @C1P4, 2, 399.00);

-- Sale 24: V-Day card
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+23, @C1P9, 1, 1950.00),
(@C1SaleFirst+23, @C1P21, 1, 1550.00),
(@C1SaleFirst+23, @C1P13, 1, 1050.00),
(@C1SaleFirst+23, @C1P35, 1, 950.00);

-- March sales items (Sales 25-32)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+24, @C1P15, 3, 370.00),
(@C1SaleFirst+24, @C1P16, 2, 499.00),
(@C1SaleFirst+24, @C1P3, 1, 249.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+25, @C1P25, 1, 799.00),
(@C1SaleFirst+25, @C1P1, 1, 499.00),
(@C1SaleFirst+25, @C1P27, 1, 369.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+26, @C1P9, 1, 1950.00),
(@C1SaleFirst+26, @C1P8, 1, 749.00),
(@C1SaleFirst+26, @C1P31, 1, 599.00),
(@C1SaleFirst+26, @C1P17, 1, 699.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+27, @C1P22, 2, 389.00),
(@C1SaleFirst+27, @C1P23, 2, 329.00),
(@C1SaleFirst+27, @C1P28, 2, 349.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+28, @C1P18, 2, 899.00),
(@C1SaleFirst+28, @C1P17, 2, 699.00),
(@C1SaleFirst+28, @C1P16, 1, 499.00),
(@C1SaleFirst+28, @C1P19, 1, 450.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+29, @C1P3, 2, 249.00),
(@C1SaleFirst+29, @C1P20, 2, 249.00),
(@C1SaleFirst+29, @C1P27, 1, 369.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+30, @C1P9, 1, 1950.00),
(@C1SaleFirst+30, @C1P2, 1, 1350.00),
(@C1SaleFirst+30, @C1P6, 1, 1100.00),
(@C1SaleFirst+30, @C1P33, 1, 1350.00);

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+31, @C1P25, 2, 799.00),
(@C1SaleFirst+31, @C1P26, 1, 799.00),
(@C1SaleFirst+31, @C1P22, 1, 389.00),
(@C1SaleFirst+31, @C1P27, 1, 369.00);

-- Sale 33 (index +32): last sale
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+32, @C1P15, 2, 370.00),
(@C1SaleFirst+32, @C1P16, 1, 499.00),
(@C1SaleFirst+32, @C1P1, 1, 499.00),
(@C1SaleFirst+32, @C1P5, 1, 399.00);

-- ============================================================================
-- REFUNDS (5)
-- ============================================================================
INSERT INTO Refunds (sale_id, amount, reason, status, approved_by, created_at) VALUES
(@C1SaleFirst+3, 499.00, 'Customer purchased wrong shade of lip product', 'approved', @C1Manager, '2026-01-16 09:00:00'),
(@C1SaleFirst+7, 249.00, 'Colourette tint already expired upon inspection', 'approved', @C1Manager, '2026-01-18 10:30:00'),
(@C1SaleFirst+12, 799.00, 'A Thousand Wishes – allergic reaction to fragrance', 'approved', @C1Owner, '2026-01-21 14:00:00'),
(@C1SaleFirst+18, 249.00, 'Nivea deo spray can dented during packaging', 'pending', NULL, '2026-02-06 11:00:00'),
(@C1SaleFirst+24, 499.00, 'Cetaphil cleanser size different from expected', 'rejected', @C1Manager, '2026-03-02 15:00:00');

-- ============================================================================
-- INVENTORY MOVEMENTS (21)
-- ============================================================================
INSERT INTO Inventory_Movements (product_id, quantity_change, movement_type, reference_type, reference_id, created_by, created_at) VALUES
(@C1P1, 40, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO1 AS NVARCHAR(50)), @C1Manager, '2026-01-07 09:00:00'),
(@C1P3, 50, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO1 AS NVARCHAR(50)), @C1Manager, '2026-01-07 09:05:00'),
(@C1P7, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO1 AS NVARCHAR(50)), @C1Manager, '2026-01-07 09:10:00'),
(@C1P2, 15, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO2 AS NVARCHAR(50)), @C1Manager, '2026-01-10 10:00:00'),
(@C1P8, 20, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO2 AS NVARCHAR(50)), @C1Manager, '2026-01-10 10:05:00'),
(@C1P9, 10, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO2 AS NVARCHAR(50)), @C1Manager, '2026-01-10 10:10:00'),
(@C1P6, 10, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO2 AS NVARCHAR(50)), @C1Manager, '2026-01-10 10:15:00'),
(@C1P15, 50, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO3 AS NVARCHAR(50)), @C1Manager, '2026-01-14 09:00:00'),
(@C1P16, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO3 AS NVARCHAR(50)), @C1Manager, '2026-01-14 09:05:00'),
(@C1P11, 40, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO4 AS NVARCHAR(50)), @C1Manager, '2026-01-17 11:00:00'),
(@C1P12, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO4 AS NVARCHAR(50)), @C1Manager, '2026-01-17 11:05:00'),
(@C1P13, 15, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO4 AS NVARCHAR(50)), @C1Manager, '2026-01-17 11:10:00'),
(@C1P25, 20, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO5 AS NVARCHAR(50)), @C1Manager, '2026-01-22 09:00:00'),
(@C1P26, 20, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO5 AS NVARCHAR(50)), @C1Manager, '2026-01-22 09:05:00'),
(@C1P22, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO6 AS NVARCHAR(50)), @C1Manager, '2026-01-27 14:00:00'),
(@C1P23, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@C1PO6 AS NVARCHAR(50)), @C1Manager, '2026-01-27 14:05:00'),
-- Adjustments
(@C1P3, -3, 'ADJUSTMENT', NULL, NULL, @C1Manager, '2026-02-05 16:00:00'),
(@C1P12, -2, 'ADJUSTMENT', NULL, NULL, @C1Manager, '2026-02-15 08:30:00'),
(@C1P27, -4, 'ADJUSTMENT', NULL, NULL, @C1Manager, '2026-02-20 09:00:00'),
-- Refund returns
(@C1P1, 1, 'STOCK_IN', 'SALE_REFUND', CAST(@C1SaleFirst+3 AS NVARCHAR(50)), @C1Manager, '2026-01-16 09:15:00'),
(@C1P3, 1, 'STOCK_IN', 'SALE_REFUND', CAST(@C1SaleFirst+7 AS NVARCHAR(50)), @C1Manager, '2026-01-18 10:45:00');

-- ============================================================================
-- EXPENSES (15)
-- ============================================================================
INSERT INTO Expenses (company_id, expense_date, category, description, amount, payment_method, receipt_attached, receipt_url, status, created_by, created_at) VALUES
(@C1, '2026-01-05', 'Rent', 'Monthly store rental – January', 65000.00, 'check', 1, NULL, 'paid', @C1Owner, '2026-01-05'),
(@C1, '2026-01-08', 'Utilities', 'January electricity bill', 9800.00, 'cash', 1, NULL, 'paid', @C1Acct, '2026-01-08'),
(@C1, '2026-01-10', 'Utilities', 'January water bill', 2400.00, 'cash', 0, NULL, 'paid', @C1Acct, '2026-01-10'),
(@C1, '2026-01-12', 'Supplies', 'POS receipt rolls (30 pcs)', 1800.00, 'cash', 1, NULL, 'paid', @C1Manager, '2026-01-12'),
(@C1, '2026-01-15', 'Supplies', 'Branded shopping bags – 500 pcs', 6500.00, 'cash', 1, NULL, 'paid', @C1Manager, '2026-01-15'),
(@C1, '2026-01-18', 'Maintenance', 'Store aircon cleaning and check-up', 4500.00, 'cash', 1, NULL, 'paid', @C1Manager, '2026-01-18'),
(@C1, '2026-01-22', 'Internet', 'PLDT Fibr business plan – January', 2899.00, 'cash', 1, NULL, 'paid', @C1Acct, '2026-01-22'),
(@C1, '2026-02-01', 'Marketing', 'Facebook + Instagram ads – beauty promo', 12000.00, 'cash', 0, NULL, 'paid', @C1Owner, '2026-02-01'),
(@C1, '2026-02-05', 'Rent', 'Monthly store rental – February', 65000.00, 'check', 1, NULL, 'paid', @C1Owner, '2026-02-05'),
(@C1, '2026-02-10', 'Marketing', 'Valentine''s Day in-store decor & banners', 7500.00, 'cash', 1, NULL, 'paid', @C1Owner, '2026-02-10'),
(@C1, '2026-02-14', 'Salary', 'Valentine''s OT pay – 3 staff members', 3600.00, 'cash', 0, NULL, 'paid', @C1Acct, '2026-02-14'),
(@C1, '2026-02-20', 'Insurance', 'Business insurance monthly premium', 9500.00, 'check', 1, NULL, 'paid', @C1Acct, '2026-02-20'),
(@C1, '2026-03-01', 'Supplies', 'Product testers and display trays', 4200.00, 'cash', 1, NULL, 'paid', @C1Manager, '2026-03-01'),
(@C1, '2026-03-05', 'Rent', 'Monthly store rental – March', 65000.00, 'check', 1, NULL, 'paid', @C1Owner, '2026-03-05'),
(@C1, '2026-03-08', 'Maintenance', 'LED signage repair – storefront', 3200.00, 'cash', 1, NULL, 'pending', @C1Manager, '2026-03-08');

-- ============================================================================
-- PETTY CASH FUND
-- ============================================================================
IF NOT EXISTS (SELECT 1 FROM Petty_Cash_Fund WHERE company_id = @C1)
INSERT INTO Petty_Cash_Fund (company_id, current_balance, fund_ceiling, updated_at)
VALUES (@C1, 7200.00, 20000.00, GETDATE());

-- ============================================================================
-- PETTY CASH TRANSACTIONS (12)
-- ============================================================================
INSERT INTO Petty_Cash_Transactions (company_id, transaction_date, description, amount, type, requested_by, status, approved_by, created_at, receipt_url) VALUES
(@C1, '2026-01-05', 'Initial petty cash fund setup', 20000.00, 'Replenished', @C1Owner, 'approved', @C1Owner, '2026-01-05', NULL),
(@C1, '2026-01-10', 'Emergency cleaning supplies for store', 950.00, 'Expense', @C1Manager, 'approved', @C1Owner, '2026-01-10', NULL),
(@C1, '2026-01-14', 'Grab delivery fee for supplier pickup', 450.00, 'Expense', @C1Cashier1, 'approved', @C1Manager, '2026-01-14', NULL),
(@C1, '2026-01-18', 'Staff lunch – weekend inventory day', 2100.00, 'Expense', @C1Manager, 'approved', @C1Owner, '2026-01-18', NULL),
(@C1, '2026-01-25', 'Product display shelf minor repair', 1500.00, 'Expense', @C1Manager, 'approved', @C1Owner, '2026-01-25', NULL),
(@C1, '2026-02-01', 'Petty cash replenishment', 8000.00, 'Replenished', @C1Owner, 'approved', @C1Owner, '2026-02-01', NULL),
(@C1, '2026-02-10', 'Valentine''s gift wrapping supplies', 2800.00, 'Expense', @C1Cashier2, 'approved', @C1Manager, '2026-02-10', NULL),
(@C1, '2026-02-14', 'Emergency shopping bag restock', 650.00, 'Expense', @C1Cashier1, 'approved', @C1Manager, '2026-02-14', NULL),
(@C1, '2026-02-20', 'Transportation for bank deposit run', 600.00, 'Expense', @C1Acct, 'approved', @C1Manager, '2026-02-20', NULL),
(@C1, '2026-03-01', 'Office supplies – tape, markers, labels', 1200.00, 'Expense', @C1Manager, 'approved', @C1Owner, '2026-03-01', NULL),
(@C1, '2026-03-05', 'Emergency product packaging materials', 1800.00, 'Expense', @C1Cashier1, 'pending', NULL, '2026-03-05', NULL),
(@C1, '2026-03-08', 'Lalamove for rushed delivery', 400.00, 'Expense', @C1Manager, 'rejected', @C1Owner, '2026-03-08', NULL);

-- ============================================================================
-- ACCOUNTING TRANSACTIONS (13)
-- ============================================================================
INSERT INTO Accounting_Transactions (company_id, reference_type, reference_id, amount, transaction_type, status, created_at, description, justification, authorized_by) VALUES
(@C1, 'cash_flow', 1, 40000.00, 'Cash In', 'approved', '2026-01-01 08:00:00', 'Initial capital for store launch', 'Owner startup capital injection', @OwnerName),
(@C1, 'cash_flow', 2, 65000.00, 'Cash Out', 'approved', '2026-01-05 09:00:00', 'January store rental payment', 'Monthly lease obligation', @OwnerName),
(@C1, 'cash_flow', 3, 26100.00, 'Cash Out', 'approved', '2026-01-07 10:00:00', 'Payment to BeautyBox Distribution – PO#1', 'Lip + foundation restock', @OwnerName),
(@C1, 'cash_flow', 4, 31900.00, 'Cash Out', 'approved', '2026-01-10 11:00:00', 'Payment to Cosmetics Hub Manila – PO#2', 'Premium beauty product restock', @OwnerName),
(@C1, 'cash_flow', 5, 20000.00, 'Cash In', 'approved', '2026-02-01 08:00:00', 'February working capital allocation', 'Monthly capital replenishment', @OwnerName),
(@C1, 'cash_flow', 6, 65000.00, 'Cash Out', 'approved', '2026-02-05 09:00:00', 'February store rental payment', 'Monthly lease obligation', @OwnerName),
(@C1, 'cash_flow', 7, 12000.00, 'Cash Out', 'approved', '2026-02-01 10:00:00', 'Valentine''s marketing budget – social media', 'Approved ad spend for V-Day promos', @OwnerName),
(@C1, 'cash_flow', 8, 9500.00, 'Cash Out', 'approved', '2026-02-20 10:00:00', 'Business insurance premium – February', 'Monthly insurance obligation', @AcctName),
(@C1, 'cash_flow', 9, 25000.00, 'Cash In', 'approved', '2026-03-01 08:00:00', 'March operating capital allocation', 'Monthly capital replenishment', @OwnerName),
(@C1, 'cash_flow', 10, 65000.00, 'Cash Out', 'approved', '2026-03-05 09:00:00', 'March store rental payment', 'Monthly lease obligation', @OwnerName),
(@C1, 'cash_flow', 11, 12400.00, 'Cash Out', 'approved', '2026-02-24 09:00:00', 'Payment to Hair Essentials PH – PO#6', 'Hair care products supplier payment', @AcctName),
(@C1, 'cash_flow', 12, 5000.00, 'Cash In', 'approved', '2026-03-07 08:00:00', 'Owner emergency fund top-up', 'For pending supplier payments', @OwnerName),
(@C1, 'cash_flow', 13, 3200.00, 'Cash Out', 'pending', '2026-03-08 14:00:00', 'LED signage repair – awaiting approval', 'Storefront maintenance quote', NULL);

-- ============================================================================
-- PERMISSION REQUESTS (6)
-- ============================================================================
INSERT INTO Permission_Requests (company_id, requested_by, request_type, status, notes, created_at) VALUES
(@C1, @C1Cashier1, 'profile_update', 'approved', 'Update contact number – new number', '2026-01-10 09:00:00'),
(@C1, @C1Cashier1, 'refund', 'approved', 'Customer returned lip product – wrong shade', '2026-01-16 09:00:00'),
(@C1, @C1Manager, 'store_update', 'approved', 'Update store operating hours – extended V-Day hours', '2026-02-10 11:00:00'),
(@C1, @C1Cashier1, 'void', 'pending', 'Wrong barcode scanned – need to void transaction', '2026-02-06 10:00:00'),
(@C1, @C1Acct, 'profile_update', 'approved', 'Update email – company domain migration', '2026-02-15 09:30:00'),
(@C1, @C1Cashier2, 'refund', 'pending', 'Customer returning body mist – doesn''t like scent', '2026-03-08 14:00:00');

-- ============================================================================
-- SUPPLIER REQUESTS (5)
-- ============================================================================
INSERT INTO Supplier_Requests (company_id, requested_by, supplier_name, contact_info, address, reason, status, reviewed_by, reviewed_at, notes, created_at) VALUES
(@C1, @C1Manager, 'Sunnies Face Direct', 'wholesale@sunniesface.ph', 'BGC Corporate Center, Taguig', 'High customer demand for Sunnies Face lip products', 'approved', @C1Owner, '2026-01-20 10:00:00', 'Approved – great local PH brand', '2026-01-18 09:00:00'),
(@C1, @C1Manager, 'Glow Recipe PH Dist.', 'supply@glowrecipeph.com', '5F Shangri-La Plaza, Mandaluyong', 'Want to add K-beauty watermelon skincare line', 'approved', @C1Owner, '2026-02-05 11:00:00', 'Good for skincare section expansion', '2026-02-03 14:00:00'),
(@C1, @C1Cashier1, 'BYS Cosmetics PH', 'partner@byscosmeticsph.com', '12 Sen. Gil Puyat Ave., Makati', 'Affordable brand customers keep asking about', 'pending', NULL, NULL, NULL, '2026-02-20 09:00:00'),
(@C1, @C1Manager, 'Issy & Co.', 'wholesale@issyandco.ph', 'Unit 8, The Podium, Ortigas', 'Popular local clean beauty brand – high demand', 'approved', @C1Owner, '2026-03-02 09:00:00', 'Perfect fit for our clean beauty lineup', '2026-02-28 15:00:00'),
(@C1, @C1Manager, 'No Name Trading', 'fake@email.com', 'Unknown location', 'Testing supplier request process', 'rejected', @C1Owner, '2026-03-01 10:00:00', 'Rejected – unverified supplier', '2026-02-27 16:00:00');

-- ============================================================================
-- AUDIT LOGS (26)
-- ============================================================================
INSERT INTO Audit_Logs (user_id, company_id, module_name, submodule_name, action_type, reference_id, details, created_at) VALUES
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Manager, 'Created manager account', '2026-01-02 08:00:00'),
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Cashier1, 'Created cashier account', '2026-01-02 08:05:00'),
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Cashier2, 'Created cashier account', '2026-01-03 08:00:00'),
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Acct, 'Created accounting account', '2026-01-03 08:05:00'),
(@C1Manager, @C1, 'Inventory', 'Products', 'create', @C1P1, 'Added new product: SuperStay Vinyl Ink Liquid Lip', '2026-01-04 09:00:00'),
(@C1Manager, @C1, 'Inventory', 'Products', 'create', @C1P2, 'Added new product: MAC Matte Lipstick Velvet Teddy', '2026-01-04 09:05:00'),
(@C1Manager, @C1, 'Inventory', 'Products', 'create', @C1P7, 'Added new product: Fit Me Matte Foundation 220', '2026-01-04 09:10:00'),
(@C1Manager, @C1, 'Inventory', 'Products', 'update', @C1P1, 'Updated stock: SuperStay Vinyl Ink +40 units from PO', '2026-01-07 09:00:00'),
(@C1Manager, @C1, 'Inventory', 'Products', 'update', @C1P3, 'Adjusted stock: 3 Colourette tints near expiry – disposed', '2026-02-05 16:00:00'),
(@C1Manager, @C1, 'Purchases', 'Purchase Orders', 'create', @C1PO1, 'Created PO for BeautyBox Distribution – P26,100', '2026-01-05 09:00:00'),
(@C1Manager, @C1, 'Purchases', 'Purchase Orders', 'update', @C1PO1, 'Marked PO as received – all items verified', '2026-01-07 09:00:00'),
(@C1Owner, @C1, 'Purchases', 'Purchase Orders', 'create', @C1PO4, 'Created PO for Glamour Supply – P22,400', '2026-01-15 11:00:00'),
(@C1Owner, @C1, 'Purchases', 'Purchase Orders', 'update', @C1PO8, 'Cancelled PO for Premium Beauty Imports – budget issue', '2026-03-01 10:00:00'),
(@C1Cashier1, @C1, 'Sales', 'Transactions', 'create', @C1SaleFirst, 'Processed sale – P1,747 (CASH) – lip products', '2026-01-15 09:15:00'),
(@C1Cashier1, @C1, 'Sales', 'Transactions', 'create', @C1SaleFirst+8, 'Processed sale – P3,299 (CARD) – eye cosmetics', '2026-01-20 09:00:00'),
(@C1Cashier1, @C1, 'Sales', 'Transactions', 'create', @C1SaleFirst+21, 'Processed Valentine''s mega sale – P11,500 (CARD)', '2026-02-14 10:00:00'),
(@C1Manager, @C1, 'Sales', 'Refunds', 'create', NULL, 'Approved refund P499 – wrong lip shade', '2026-01-16 09:00:00'),
(@C1Owner, @C1, 'Sales', 'Refunds', 'create', NULL, 'Approved refund P799 – fragrance allergic reaction', '2026-01-21 14:00:00'),
(@C1Cashier1, @C1, 'Cash Management', 'Cash Sessions', 'create', NULL, 'Opened cash drawer – P5,000 opening balance', '2026-01-15 08:00:00'),
(@C1Cashier1, @C1, 'Cash Management', 'Cash Sessions', 'update', NULL, 'Closed cash drawer – P16,890 closing (exact match)', '2026-01-15 17:00:00'),
(@C1Acct, @C1, 'Accounting', 'Cash Flow', 'create', NULL, 'Recorded February rental payment – P65,000', '2026-02-05 09:00:00'),
(@C1Acct, @C1, 'Accounting', 'Expenses', 'create', NULL, 'Recorded insurance premium – P9,500', '2026-02-20 10:00:00'),
(@C1Owner, @C1, 'Settings', 'Company', 'update', NULL, 'Updated receipt footer message', '2026-01-01 10:00:00'),
(@C1Owner, @C1, 'Settings', 'Company', 'update', NULL, 'Configured tax rate to 12%', '2026-01-01 10:05:00');

-- ============================================================================
-- DONE
-- ============================================================================
COMMIT TRANSACTION;
PRINT '=========================================================';
PRINT 'Company 1 Seeder completed successfully!';
PRINT '=========================================================';
PRINT '';
PRINT 'Company ID 1 — Seeded Data:';
PRINT '  - 10 Categories, 18 Brands, 8 Suppliers';
PRINT '  - 35 Products (beauty & cosmetics)';
PRINT '  - 8 Purchase Orders, 18 PO Items, 7 Supplier Payments';
PRINT '  - 6 Cash Sessions, 33 Sales, 90+ Sale Items';
PRINT '  - 5 Refunds, 21 Inventory Movements';
PRINT '  - 15 Expenses, 1 Petty Cash Fund, 12 Petty Cash Txns';
PRINT '  - 13 Accounting Txns, 6 Permission Requests';
PRINT '  - 5 Supplier Requests, 24 Audit Logs';
PRINT '=========================================================';

END TRY
BEGIN CATCH
    ROLLBACK TRANSACTION;
    PRINT 'ERROR: Company 1 Seeder failed!';
    PRINT 'Error Number: ' + CAST(ERROR_NUMBER() AS NVARCHAR(10));
    PRINT 'Error Message: ' + ERROR_MESSAGE();
    PRINT 'Error Line: ' + CAST(ERROR_LINE() AS NVARCHAR(10));
END CATCH;
