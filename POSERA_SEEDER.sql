-- ============================================================================
-- POSÉRA: Intelligent POS & ERP System for Beauty Retail Businesses
-- Comprehensive SQL Seeder Script for SSMS
-- ============================================================================
-- System:  POSÉRA – Beauty & Cosmetics Retail POS/ERP
-- Author:  Jackie Claire A. Poledo
-- Date:    2026
-- ============================================================================
-- INSTRUCTIONS:
--   1. Open this script in SQL Server Management Studio (SSMS)
--   2. Connect to your POSÉRA database
--   3. Execute the entire script (F5)
--   4. The SuperAdmin account is created by the backend on startup.
--      All demo users below use password: Demo@123456
--   5. After running, generate a real BCrypt hash from any running
--      instance of the app, or use the /api/auth/register endpoint.
-- ============================================================================
-- NOTE ON PASSWORDS:
--   BCrypt hashes cannot be generated in T-SQL. The placeholder below is
--   a valid BCrypt format. After seeding, either:
--     a) Update password_hash via the backend API, OR
--     b) Use the app's registration/reset flow, OR
--     c) Run this C# snippet to generate a hash:
--        BCrypt.Net.BCrypt.HashPassword("Demo@123456")
-- ============================================================================

SET NOCOUNT ON;
BEGIN TRANSACTION;
BEGIN TRY

-- ============================================================================
-- 1. SUBSCRIPTION PLANS (4 plans for beauty retail SaaS)
-- ============================================================================
-- Only insert plans that don't already exist (unique plan_name constraint)

IF NOT EXISTS (SELECT 1 FROM Subscription_Plans WHERE plan_name = 'FREE')
INSERT INTO Subscription_Plans (plan_name, price, duration_days, enabled_modules, is_active)
VALUES ('FREE', 0.00, 14, 'store_mgmt,sales', 1);

IF NOT EXISTS (SELECT 1 FROM Subscription_Plans WHERE plan_name = 'Starter')
INSERT INTO Subscription_Plans (plan_name, price, duration_days, enabled_modules, is_active)
VALUES ('Starter', 799.00, 30, 'store_mgmt,inventory,sales,user_mgmt', 1);

IF NOT EXISTS (SELECT 1 FROM Subscription_Plans WHERE plan_name = 'Professional')
INSERT INTO Subscription_Plans (plan_name, price, duration_days, enabled_modules, is_active)
VALUES ('Professional', 1499.00, 30, 'store_mgmt,inventory,sales,purchases,user_mgmt,reports', 1);

IF NOT EXISTS (SELECT 1 FROM Subscription_Plans WHERE plan_name = 'Enterprise')
INSERT INTO Subscription_Plans (plan_name, price, duration_days, enabled_modules, is_active)
VALUES ('Enterprise', 2999.00, 30, 'store_mgmt,inventory,sales,purchases,user_mgmt,reports,audit,accounting', 1);

-- Grab plan IDs
DECLARE @PlanFree INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'FREE');
DECLARE @PlanStarter INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'Starter');
DECLARE @PlanPro INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'Professional');
DECLARE @PlanEnterprise INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'Enterprise');

-- ============================================================================
-- 2. COMPANIES (Beauty Retail Businesses)
-- ============================================================================
-- BCrypt hash placeholder for "Demo@123456"
DECLARE @DemoHash NVARCHAR(255) = '$2a$11$K8ZnA5XvY2QwT9mR3oL1CuJdP7bNfE4hGsIwMV0eTkxQpO6rSyHa.';

INSERT INTO Companies (company_name, address, contact_email, contact_number, logo_url, status, created_at) VALUES
('Glow Beauty Co.', '2F Ayala Malls Manila Bay, Parañaque City', 'admin@glowbeauty.ph', '09171234567', NULL, 'active', '2026-01-15'),
('Bloom Cosmetics PH', '3F SM Megamall, Ortigas, Mandaluyong City', 'hello@bloomcosmetics.ph', '09281234567', NULL, 'active', '2026-01-20'),
('Radiance Beauty Hub', 'G/F Robinsons Galleria, Quezon City', 'info@radiancebeauty.ph', '09351234567', NULL, 'trial', '2026-02-01');

DECLARE @CompGlow INT = (SELECT company_id FROM Companies WHERE contact_email = 'admin@glowbeauty.ph');
DECLARE @CompBloom INT = (SELECT company_id FROM Companies WHERE contact_email = 'hello@bloomcosmetics.ph');
DECLARE @CompRadiance INT = (SELECT company_id FROM Companies WHERE contact_email = 'info@radiancebeauty.ph');

-- ============================================================================
-- 3. COMPANY SETTINGS
-- ============================================================================
INSERT INTO Company_Settings (company_id, tax_rate, receipt_footer, currency, timezone, updated_at) VALUES
(@CompGlow, 12.00, 'Thank you for choosing Glow Beauty Co.! Beauty starts here.', 'PHP', 'Asia/Manila', GETDATE()),
(@CompBloom, 12.00, 'Bloom Cosmetics PH – Your glow, our passion. Visit us again!', 'PHP', 'Asia/Manila', GETDATE()),
(@CompRadiance, 12.00, 'Radiance Beauty Hub – Shine brighter every day!', 'PHP', 'Asia/Manila', GETDATE());

-- ============================================================================
-- 4. SUBSCRIPTIONS
-- ============================================================================
INSERT INTO Subscriptions (company_id, plan_id, start_date, end_date, payment_method, status) VALUES
(@CompGlow, @PlanEnterprise, '2026-01-15', '2026-02-14', 'paypal', 'active'),
(@CompBloom, @PlanPro, '2026-01-20', '2026-02-19', 'paypal', 'active'),
(@CompRadiance, @PlanFree, '2026-02-01', '2026-02-15', 'trial', 'trialing');

-- ============================================================================
-- 5. USERS (Beauty Store Staff)
-- ============================================================================
-- Glow Beauty Co. users
INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at) VALUES
(@CompGlow, 'Jackie Claire Poledo', 'jackie@glowbeauty.ph', '09171234501', @DemoHash, 'owner', 1, '2026-01-15'),
(@CompGlow, 'Maria Angelica Santos', 'angelica@glowbeauty.ph', '09171234502', @DemoHash, 'manager', 1, '2026-01-16'),
(@CompGlow, 'Alyssa Mae Reyes', 'alyssa@glowbeauty.ph', '09171234503', @DemoHash, 'cashier', 1, '2026-01-16'),
(@CompGlow, 'Patricia Joy Cruz', 'patricia@glowbeauty.ph', '09171234504', @DemoHash, 'cashier', 1, '2026-01-17'),
(@CompGlow, 'Diana Rose Garcia', 'diana@glowbeauty.ph', '09171234505', @DemoHash, 'accounting', 1, '2026-01-17');

-- Bloom Cosmetics PH users
INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at) VALUES
(@CompBloom, 'Camille Ysabel Torres', 'camille@bloomcosmetics.ph', '09281234501', @DemoHash, 'owner', 1, '2026-01-20'),
(@CompBloom, 'Bianca Leigh Mendoza', 'bianca@bloomcosmetics.ph', '09281234502', @DemoHash, 'manager', 1, '2026-01-21'),
(@CompBloom, 'Janelle Kris Ramos', 'janelle@bloomcosmetics.ph', '09281234503', @DemoHash, 'cashier', 1, '2026-01-21'),
(@CompBloom, 'Sofia Angela Lim', 'sofia@bloomcosmetics.ph', '09281234504', @DemoHash, 'accounting', 1, '2026-01-22');

-- Radiance Beauty Hub users
INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at) VALUES
(@CompRadiance, 'Ella Marie Villanueva', 'ella@radiancebeauty.ph', '09351234501', @DemoHash, 'owner', 1, '2026-02-01'),
(@CompRadiance, 'Andrea Nicole Castillo', 'andrea@radiancebeauty.ph', '09351234502', @DemoHash, 'cashier', 1, '2026-02-02');

-- Grab user IDs for Glow Beauty Co. (primary demo company)
DECLARE @UOwnerGlow INT      = (SELECT user_id FROM Users WHERE email = 'jackie@glowbeauty.ph');
DECLARE @UManagerGlow INT    = (SELECT user_id FROM Users WHERE email = 'angelica@glowbeauty.ph');
DECLARE @UCashier1Glow INT   = (SELECT user_id FROM Users WHERE email = 'alyssa@glowbeauty.ph');
DECLARE @UCashier2Glow INT   = (SELECT user_id FROM Users WHERE email = 'patricia@glowbeauty.ph');
DECLARE @UAccountingGlow INT = (SELECT user_id FROM Users WHERE email = 'diana@glowbeauty.ph');

-- Grab user IDs for Bloom Cosmetics PH
DECLARE @UOwnerBloom INT   = (SELECT user_id FROM Users WHERE email = 'camille@bloomcosmetics.ph');
DECLARE @UManagerBloom INT = (SELECT user_id FROM Users WHERE email = 'bianca@bloomcosmetics.ph');
DECLARE @UCashierBloom INT = (SELECT user_id FROM Users WHERE email = 'janelle@bloomcosmetics.ph');

-- Grab user IDs for Radiance
DECLARE @UOwnerRadiance INT   = (SELECT user_id FROM Users WHERE email = 'ella@radiancebeauty.ph');
DECLARE @UCashierRadiance INT = (SELECT user_id FROM Users WHERE email = 'andrea@radiancebeauty.ph');

-- ============================================================================
-- 6. CATEGORIES (Beauty & Cosmetics – Glow Beauty Co.)
-- ============================================================================
INSERT INTO Categories (company_id, category_name, description, status, created_at) VALUES
(@CompGlow, 'Lipsticks & Lip Care', 'Lipsticks, lip tints, lip balms, lip glosses, and lip liners', 'active', '2026-01-15'),
(@CompGlow, 'Foundations & Base', 'Foundations, concealers, primers, BB creams, and setting powders', 'active', '2026-01-15'),
(@CompGlow, 'Eye Makeup', 'Eyeshadow palettes, eyeliners, mascaras, and brow products', 'active', '2026-01-15'),
(@CompGlow, 'Skincare', 'Moisturizers, serums, sunscreens, toners, and cleansers', 'active', '2026-01-15'),
(@CompGlow, 'Blush & Contour', 'Blush, bronzers, highlighters, and contour kits', 'active', '2026-01-15'),
(@CompGlow, 'Hair Care', 'Shampoos, conditioners, hair oils, and styling products', 'active', '2026-01-15'),
(@CompGlow, 'Nail Care', 'Nail polish, gel polish, nail tools, and nail treatments', 'active', '2026-01-15'),
(@CompGlow, 'Fragrances', 'Perfumes, body mists, and cologne for men and women', 'active', '2026-01-15'),
(@CompGlow, 'Body Care', 'Lotions, body wash, scrubs, and deodorants', 'active', '2026-01-15'),
(@CompGlow, 'Makeup Tools', 'Brushes, sponges, eyelash curlers, and makeup bags', 'active', '2026-01-15'),
(@CompGlow, 'Sun Care', 'Sunscreens, after-sun care, and tanning products', 'active', '2026-01-15'),
(@CompGlow, 'Men''s Grooming', 'Beard oil, aftershave, men''s skincare, and styling', 'active', '2026-01-15');

-- Categories for Bloom Cosmetics PH
INSERT INTO Categories (company_id, category_name, description, status, created_at) VALUES
(@CompBloom, 'Lip Products', 'All lip makeup and lip care products', 'active', '2026-01-20'),
(@CompBloom, 'Face Makeup', 'Foundations, powders, primers, and face makeup', 'active', '2026-01-20'),
(@CompBloom, 'Eye Cosmetics', 'Eyeshadow, eyeliner, mascara, and brow products', 'active', '2026-01-20'),
(@CompBloom, 'Skin Essentials', 'Moisturizers, cleansers, toners, and treatments', 'active', '2026-01-20'),
(@CompBloom, 'Fragrances', 'Perfumes, body sprays, and scented products', 'active', '2026-01-20'),
(@CompBloom, 'Tools & Accessories', 'Brushes, sponges, mirrors, and beauty tools', 'active', '2026-01-20');

-- Grab Glow category IDs
DECLARE @CatLips INT     = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Lipsticks & Lip Care');
DECLARE @CatFoundation INT = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Foundations & Base');
DECLARE @CatEye INT      = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Eye Makeup');
DECLARE @CatSkincare INT = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Skincare');
DECLARE @CatBlush INT    = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Blush & Contour');
DECLARE @CatHair INT     = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Hair Care');
DECLARE @CatNail INT     = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Nail Care');
DECLARE @CatFragrance INT = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Fragrances');
DECLARE @CatBody INT     = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Body Care');
DECLARE @CatTools INT    = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Makeup Tools');
DECLARE @CatSun INT      = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Sun Care');
DECLARE @CatMens INT     = (SELECT TOP 1 category_id FROM Categories WHERE company_id = @CompGlow AND category_name = 'Men''s Grooming');

-- ============================================================================
-- 7. BRANDS (Real Beauty & Cosmetics Brands)
-- ============================================================================
INSERT INTO Brands (company_id, brand_name, status, created_at) VALUES
(@CompGlow, 'Maybelline', 'active', '2026-01-15'),
(@CompGlow, 'L''Oréal Paris', 'active', '2026-01-15'),
(@CompGlow, 'MAC Cosmetics', 'active', '2026-01-15'),
(@CompGlow, 'Revlon', 'active', '2026-01-15'),
(@CompGlow, 'NYX Professional', 'active', '2026-01-15'),
(@CompGlow, 'Glossier', 'active', '2026-01-15'),
(@CompGlow, 'The Ordinary', 'active', '2026-01-15'),
(@CompGlow, 'Cetaphil', 'active', '2026-01-15'),
(@CompGlow, 'Neutrogena', 'active', '2026-01-15'),
(@CompGlow, 'Olay', 'active', '2026-01-15'),
(@CompGlow, 'Dove', 'active', '2026-01-15'),
(@CompGlow, 'Pantene', 'active', '2026-01-15'),
(@CompGlow, 'OPI', 'active', '2026-01-15'),
(@CompGlow, 'Bath & Body Works', 'active', '2026-01-15'),
(@CompGlow, 'Victoria''s Secret', 'active', '2026-01-15'),
(@CompGlow, 'Nivea', 'active', '2026-01-15'),
(@CompGlow, 'Benefit Cosmetics', 'active', '2026-01-15'),
(@CompGlow, 'Fenty Beauty', 'active', '2026-01-15'),
(@CompGlow, 'Charlotte Tilbury', 'active', '2026-01-15'),
(@CompGlow, 'Happy Skin', 'active', '2026-01-15');

-- Brands for Bloom Cosmetics PH
INSERT INTO Brands (company_id, brand_name, status, created_at) VALUES
(@CompBloom, 'Maybelline', 'active', '2026-01-20'),
(@CompBloom, 'L''Oréal Paris', 'active', '2026-01-20'),
(@CompBloom, 'NYX Professional', 'active', '2026-01-20'),
(@CompBloom, 'Revlon', 'active', '2026-01-20'),
(@CompBloom, 'Glossier', 'active', '2026-01-20'),
(@CompBloom, 'The Ordinary', 'active', '2026-01-20');

-- Grab Glow brand IDs
DECLARE @BrMaybelline INT     = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Maybelline');
DECLARE @BrLoreal INT         = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'L''Oréal Paris');
DECLARE @BrMAC INT            = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'MAC Cosmetics');
DECLARE @BrRevlon INT         = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Revlon');
DECLARE @BrNYX INT            = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'NYX Professional');
DECLARE @BrGlossier INT       = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Glossier');
DECLARE @BrOrdinary INT       = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'The Ordinary');
DECLARE @BrCetaphil INT       = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Cetaphil');
DECLARE @BrNeutrogena INT     = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Neutrogena');
DECLARE @BrOlay INT           = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Olay');
DECLARE @BrDove INT           = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Dove');
DECLARE @BrPantene INT        = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Pantene');
DECLARE @BrOPI INT            = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'OPI');
DECLARE @BrBBW INT            = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Bath & Body Works');
DECLARE @BrVS INT             = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Victoria''s Secret');
DECLARE @BrNivea INT          = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Nivea');
DECLARE @BrBenefit INT        = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Benefit Cosmetics');
DECLARE @BrFenty INT          = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Fenty Beauty');
DECLARE @BrCharlotte INT      = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Charlotte Tilbury');
DECLARE @BrHappySkin INT      = (SELECT TOP 1 brand_id FROM Brands WHERE company_id = @CompGlow AND brand_name = 'Happy Skin');

-- ============================================================================
-- 8. SUPPLIERS (Beauty Distributors – Glow Beauty Co.)
-- ============================================================================
INSERT INTO Suppliers (company_id, supplier_name, contact_person, email, contact_number, address, status, created_at) VALUES
(@CompGlow, 'L''Oréal Philippines Inc.', 'Miguel Torres', 'orders@lorealdist.ph', '09171001001', '20F Net One Center, Taguig City', 'active', '2026-01-15'),
(@CompGlow, 'Maybelline PH Distributor', 'Ana Reyes', 'supply@maybellineph.com', '09171001002', '5F Paseo de Roxas, Makati City', 'active', '2026-01-15'),
(@CompGlow, 'MAC Cosmetics Manila', 'Carlos Bautista', 'wholesale@macph.com', '09171001003', 'G/F Greenbelt 5, Makati City', 'active', '2026-01-15'),
(@CompGlow, 'Beauty Alliance PH', 'Grace Villanueva', 'orders@beautyalliance.ph', '09171001004', '1234 EDSA cor. Shaw, Mandaluyong', 'active', '2026-01-16'),
(@CompGlow, 'Luxe Beauty Supply Co.', 'Carmen Dimaculangan', 'info@luxebeauty.ph', '09171001005', '88 Rizal Ave., Manila', 'active', '2026-01-16'),
(@CompGlow, 'PhilBeauty Wholesale', 'Josie Aquino', 'sales@philbeauty.ph', '09171001006', '22 Congressional Ave., QC', 'active', '2026-01-17'),
(@CompGlow, 'K-Beauty Imports PH', 'Soo-Jin Park', 'supply@kbeautymain.ph', '09171001007', '3F SM Aura Premier, Taguig', 'active', '2026-01-17'),
(@CompGlow, 'Prime Cosmetics Dist.', 'Renz Manalang', 'orders@primecosmetics.ph', '09171001008', '15 Jupiter St., Makati City', 'active', '2026-01-18'),
(@CompGlow, 'Natura Beauty Trading', 'Irene Cruz', 'purchasing@naturabeauty.ph', '09171001009', '9 Banawe St., Quezon City', 'active', '2026-01-18'),
(@CompGlow, 'Estée Lauder PH Supply', 'Patricia Lee', 'supply@esteelauderph.com', '09171001010', '28F One Ayala, Makati City', 'active', '2026-01-19');

-- Suppliers for Bloom
INSERT INTO Suppliers (company_id, supplier_name, contact_person, email, contact_number, address, status, created_at) VALUES
(@CompBloom, 'BeautyMNL Wholesale', 'Trisha Gonzales', 'wholesale@beautymnl.ph', '09281001001', '10F Ortigas Center, Pasig', 'active', '2026-01-20'),
(@CompBloom, 'CosmeticsPH Direct', 'Karen Dela Cruz', 'sales@cosmeticsph.com', '09281001002', '56 Tomas Morato, QC', 'active', '2026-01-20');

-- Grab supplier IDs for Glow
DECLARE @SupLoreal INT   = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'L''Oréal Philippines Inc.');
DECLARE @SupMaybelline INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'Maybelline PH Distributor');
DECLARE @SupMAC INT      = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'MAC Cosmetics Manila');
DECLARE @SupAlliance INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'Beauty Alliance PH');
DECLARE @SupLuxe INT     = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'Luxe Beauty Supply Co.');
DECLARE @SupPhilBeauty INT = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'PhilBeauty Wholesale');
DECLARE @SupKBeauty INT  = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'K-Beauty Imports PH');
DECLARE @SupPrime INT    = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'Prime Cosmetics Dist.');
DECLARE @SupNatura INT   = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'Natura Beauty Trading');
DECLARE @SupEstee INT    = (SELECT TOP 1 supplier_id FROM Suppliers WHERE company_id = @CompGlow AND supplier_name = 'Estée Lauder PH Supply');

-- ============================================================================
-- 9. PRODUCTS (40+ Beauty & Cosmetics Products – Glow Beauty Co.)
-- ============================================================================
-- All product_name values are ≤50 characters
INSERT INTO Products (company_id, category_id, brand_id, product_name, cost_price, selling_price, expiry_date, current_stock, min_level, status, image_url) VALUES
-- Lipsticks & Lip Care
(@CompGlow, @CatLips, @BrMaybelline, 'SuperStay Matte Ink Liquid Lip', 320.00, 549.00, '2027-06-30', 85, 15, 'active', NULL),
(@CompGlow, @CatLips, @BrMAC, 'MAC Retro Matte Lipstick Ruby Woo', 580.00, 1250.00, '2027-12-31', 40, 10, 'active', NULL),
(@CompGlow, @CatLips, @BrRevlon, 'Revlon Super Lustrous Lipstick', 280.00, 499.00, '2027-08-31', 60, 12, 'active', NULL),
(@CompGlow, @CatLips, @BrNYX, 'NYX Soft Matte Lip Cream', 250.00, 450.00, '2027-05-31', 70, 15, 'active', NULL),
(@CompGlow, @CatLips, @BrHappySkin, 'Happy Skin Lip Mallow Mousse', 220.00, 399.00, '2027-09-30', 55, 10, 'active', NULL),
(@CompGlow, @CatLips, @BrFenty, 'Fenty Gloss Bomb Heat Lip Gloss', 480.00, 950.00, '2027-11-30', 30, 8, 'active', NULL),

-- Foundations & Base
(@CompGlow, @CatFoundation, @BrMaybelline, 'Fit Me Matte Foundation 128', 280.00, 499.00, '2027-07-31', 90, 15, 'active', NULL),
(@CompGlow, @CatFoundation, @BrLoreal, 'L''Oréal True Match Foundation', 350.00, 699.00, '2027-10-31', 65, 12, 'active', NULL),
(@CompGlow, @CatFoundation, @BrMAC, 'MAC Studio Fix Fluid SPF15', 680.00, 2150.00, '2027-12-31', 25, 8, 'active', NULL),
(@CompGlow, @CatFoundation, @BrFenty, 'Fenty Pro Filt''r Soft Matte', 720.00, 2100.00, '2027-11-30', 20, 5, 'active', NULL),
(@CompGlow, @CatFoundation, @BrCharlotte, 'Charlotte Tilbury Airbrush Flawls', 850.00, 2650.00, '2028-01-31', 15, 5, 'active', NULL),

-- Eye Makeup
(@CompGlow, @CatEye, @BrMaybelline, 'Lash Sensational Sky High Mascara', 220.00, 449.00, '2027-06-30', 100, 20, 'active', NULL),
(@CompGlow, @CatEye, @BrNYX, 'NYX Epic Ink Liner Waterproof', 180.00, 350.00, '2027-04-30', 80, 15, 'active', NULL),
(@CompGlow, @CatEye, @BrMAC, 'MAC Eye Shadow Palette x9 Burgundy', 880.00, 2800.00, '2028-03-31', 18, 5, 'active', NULL),
(@CompGlow, @CatEye, @BrBenefit, 'Benefit Precisely My Brow Pencil', 350.00, 1150.00, '2027-09-30', 35, 8, 'active', NULL),

-- Skincare
(@CompGlow, @CatSkincare, @BrOrdinary, 'Niacinamide 10% + Zinc 1% 30ml', 180.00, 390.00, '2027-08-31', 120, 20, 'active', NULL),
(@CompGlow, @CatSkincare, @BrCetaphil, 'Cetaphil Gentle Skin Cleanser', 280.00, 549.00, '2028-01-31', 95, 15, 'active', NULL),
(@CompGlow, @CatSkincare, @BrNeutrogena, 'Hydro Boost Water Gel Moisturizer', 350.00, 799.00, '2027-12-31', 70, 12, 'active', NULL),
(@CompGlow, @CatSkincare, @BrOlay, 'Olay Regenerist Micro-Sculpting', 420.00, 1299.00, '2027-10-31', 40, 8, 'active', NULL),
(@CompGlow, @CatSkincare, @BrOrdinary, 'Hyaluronic Acid 2% + B5 Serum', 160.00, 350.00, '2027-07-31', 110, 20, 'active', NULL),
(@CompGlow, @CatSkincare, @BrGlossier, 'Glossier Milky Jelly Cleanser', 380.00, 890.00, '2027-11-30', 30, 8, 'active', NULL),

-- Blush & Contour
(@CompGlow, @CatBlush, @BrNYX, 'NYX Sweet Cheeks Creamy Blush', 220.00, 450.00, '2027-09-30', 50, 10, 'active', NULL),
(@CompGlow, @CatBlush, @BrBenefit, 'Benefit Dandelion Blush Pink', 480.00, 1650.00, '2028-01-31', 22, 5, 'active', NULL),
(@CompGlow, @CatBlush, @BrFenty, 'Fenty Cheeks Out Cream Blush', 420.00, 1150.00, '2027-12-31', 28, 8, 'active', NULL),

-- Hair Care
(@CompGlow, @CatHair, @BrPantene, 'Pantene Pro-V Total Damage Care', 180.00, 349.00, '2028-06-30', 80, 15, 'active', NULL),
(@CompGlow, @CatHair, @BrDove, 'Dove Keratin Repair Conditioner', 160.00, 299.00, '2028-05-31', 75, 15, 'active', NULL),
(@CompGlow, @CatHair, @BrLoreal, 'L''Oréal Extraordinary Oil Serum', 280.00, 599.00, '2028-03-31', 45, 10, 'active', NULL),

-- Nail Care
(@CompGlow, @CatNail, @BrOPI, 'OPI Infinite Shine Bubble Bath', 280.00, 650.00, '2028-12-31', 55, 10, 'active', NULL),
(@CompGlow, @CatNail, @BrOPI, 'OPI GelColor Big Apple Red', 350.00, 799.00, '2028-12-31', 40, 8, 'active', NULL),
(@CompGlow, @CatNail, @BrRevlon, 'Revlon Ultra HD Snap Nail Polish', 120.00, 249.00, '2028-06-30', 65, 12, 'active', NULL),

-- Fragrances
(@CompGlow, @CatFragrance, @BrVS, 'VS Bombshell Body Mist 250ml', 380.00, 899.00, '2028-06-30', 45, 8, 'active', NULL),
(@CompGlow, @CatFragrance, @BrBBW, 'Japanese Cherry Blossom Mist', 350.00, 799.00, '2028-12-31', 50, 10, 'active', NULL),

-- Body Care
(@CompGlow, @CatBody, @BrNivea, 'Nivea Extra White Lotion 400ml', 180.00, 349.00, '2028-03-31', 100, 20, 'active', NULL),
(@CompGlow, @CatBody, @BrDove, 'Dove Deeply Nourishing Body Wash', 150.00, 289.00, '2028-04-30', 90, 15, 'active', NULL),
(@CompGlow, @CatBody, @BrBBW, 'A Thousand Wishes Body Cream', 380.00, 850.00, '2028-06-30', 35, 8, 'active', NULL),

-- Makeup Tools
(@CompGlow, @CatTools, @BrNYX, 'NYX Total Control Drop Foundation', 280.00, 550.00, NULL, 45, 10, 'active', NULL),
(@CompGlow, @CatTools, @BrBenefit, 'Benefit Brow Contour Pro Pencil', 400.00, 1250.00, '2028-06-30', 30, 5, 'active', NULL),

-- Sun Care
(@CompGlow, @CatSun, @BrNeutrogena, 'Ultra Sheer Dry-Touch SPF70', 350.00, 749.00, '2027-09-30', 60, 12, 'active', NULL),
(@CompGlow, @CatSun, @BrLoreal, 'L''Oréal UV Defender Matte SPF50', 300.00, 599.00, '2027-10-31', 55, 10, 'active', NULL),

-- Men's Grooming
(@CompGlow, @CatMens, @BrNivea, 'Nivea Men Deep Impact Face Wash', 140.00, 279.00, '2028-02-28', 50, 10, 'active', NULL),
(@CompGlow, @CatMens, @BrDove, 'Dove Men+Care Extra Fresh Wash', 160.00, 319.00, '2028-01-31', 45, 10, 'active', NULL);

-- Grab product IDs for Glow (by name for referencing in sales/POs)
DECLARE @P1 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'SuperStay Matte Ink Liquid Lip');
DECLARE @P2 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'MAC Retro Matte Lipstick Ruby Woo');
DECLARE @P3 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Revlon Super Lustrous Lipstick');
DECLARE @P4 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'NYX Soft Matte Lip Cream');
DECLARE @P5 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Happy Skin Lip Mallow Mousse');
DECLARE @P6 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Fenty Gloss Bomb Heat Lip Gloss');
DECLARE @P7 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Fit Me Matte Foundation 128');
DECLARE @P8 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'L''Oréal True Match Foundation');
DECLARE @P9 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'MAC Studio Fix Fluid SPF15');
DECLARE @P10 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Fenty Pro Filt''r Soft Matte');
DECLARE @P11 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Lash Sensational Sky High Mascara');
DECLARE @P12 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'NYX Epic Ink Liner Waterproof');
DECLARE @P13 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Niacinamide 10% + Zinc 1% 30ml');
DECLARE @P14 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Cetaphil Gentle Skin Cleanser');
DECLARE @P15 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Hydro Boost Water Gel Moisturizer');
DECLARE @P16 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Olay Regenerist Micro-Sculpting');
DECLARE @P17 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'NYX Sweet Cheeks Creamy Blush');
DECLARE @P18 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Pantene Pro-V Total Damage Care');
DECLARE @P19 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'OPI Infinite Shine Bubble Bath');
DECLARE @P20 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'VS Bombshell Body Mist 250ml');
DECLARE @P21 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Nivea Extra White Lotion 400ml');
DECLARE @P22 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Dove Deeply Nourishing Body Wash');
DECLARE @P23 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Ultra Sheer Dry-Touch SPF70');
DECLARE @P24 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Japanese Cherry Blossom Mist');
DECLARE @P25 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Glossier Milky Jelly Cleanser');
DECLARE @P26 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Benefit Dandelion Blush Pink');
DECLARE @P27 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Fenty Cheeks Out Cream Blush');
DECLARE @P28 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'L''Oréal UV Defender Matte SPF50');
DECLARE @P29 INT = (SELECT TOP 1 product_id FROM Products WHERE company_id = @CompGlow AND product_name = 'Nivea Men Deep Impact Face Wash');

-- ============================================================================
-- 10. PURCHASE ORDERS (Restocking beauty inventory)
-- ============================================================================
-- PO 1: Lipstick restock from Maybelline distributor
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupMaybelline, @CompGlow, @UManagerGlow, 32000.00, 'received', '2026-01-20 09:00:00');
DECLARE @PO1 INT = SCOPE_IDENTITY();

-- PO 2: Foundation restock from L'Oreal
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupLoreal, @CompGlow, @UManagerGlow, 28000.00, 'received', '2026-01-22 10:30:00');
DECLARE @PO2 INT = SCOPE_IDENTITY();

-- PO 3: MAC products restock
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupMAC, @CompGlow, @UOwnerGlow, 45600.00, 'received', '2026-01-25 11:00:00');
DECLARE @PO3 INT = SCOPE_IDENTITY();

-- PO 4: Skincare products from Beauty Alliance
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupAlliance, @CompGlow, @UManagerGlow, 21600.00, 'received', '2026-01-28 09:15:00');
DECLARE @PO4 INT = SCOPE_IDENTITY();

-- PO 5: Body care & fragrances from Luxe Beauty
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupLuxe, @CompGlow, @UManagerGlow, 18900.00, 'received', '2026-02-01 10:00:00');
DECLARE @PO5 INT = SCOPE_IDENTITY();

-- PO 6: Hair care from PhilBeauty Wholesale
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupPhilBeauty, @CompGlow, @UManagerGlow, 15200.00, 'received', '2026-02-03 08:30:00');
DECLARE @PO6 INT = SCOPE_IDENTITY();

-- PO 7: Nail products from Prime Cosmetics
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupPrime, @CompGlow, @UManagerGlow, 12600.00, 'received', '2026-02-05 14:00:00');
DECLARE @PO7 INT = SCOPE_IDENTITY();

-- PO 8: Pending order – suncare restock
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupNatura, @CompGlow, @UManagerGlow, 19500.00, 'pending', '2026-02-28 09:00:00');
DECLARE @PO8 INT = SCOPE_IDENTITY();

-- PO 9: K-Beauty imports – skincare serums
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupKBeauty, @CompGlow, @UManagerGlow, 16800.00, 'received', '2026-02-07 09:45:00');
DECLARE @PO9 INT = SCOPE_IDENTITY();

-- PO 10: Cancelled order
INSERT INTO Purchase_Orders (supplier_id, company_id, created_by, total_amount, status, created_at)
VALUES (@SupEstee, @CompGlow, @UOwnerGlow, 42500.00, 'cancelled', '2026-02-10 11:30:00');
DECLARE @PO10 INT = SCOPE_IDENTITY();

-- ============================================================================
-- 11. PURCHASE ORDER ITEMS
-- ============================================================================
-- PO1 items (Maybelline lipstick restock)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO1, @P1, 50, 320.00, 16000.00),
(@PO1, @P7, 40, 280.00, 11200.00),
(@PO1, @P11, 20, 220.00, 4400.00);

-- PO2 items (L'Oreal foundations & hair)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO2, @P8, 30, 350.00, 10500.00),
(@PO2, @P28, 30, 300.00, 9000.00);

-- PO3 items (MAC premium products)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO3, @P2, 20, 580.00, 11600.00),
(@PO3, @P9, 15, 680.00, 10200.00);

-- PO4 items (Skincare products)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO4, @P13, 60, 180.00, 10800.00),
(@PO4, @P14, 40, 280.00, 11200.00);

-- PO5 items (Body care & fragrances)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO5, @P20, 25, 380.00, 9500.00),
(@PO5, @P21, 30, 180.00, 5400.00),
(@PO5, @P22, 25, 150.00, 3750.00);

-- PO6 items (Hair care)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO6, @P18, 40, 180.00, 7200.00);

-- PO7 items (Nail products)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO7, @P19, 30, 280.00, 8400.00);

-- PO8 items (Pending suncare order)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO8, @P23, 30, 350.00, 10500.00),
(@PO8, @P28, 30, 300.00, 9000.00);

-- PO9 items (K-Beauty serums)
INSERT INTO Purchase_Order_Items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES
(@PO9, @P13, 40, 180.00, 7200.00),
(@PO9, @P15, 20, 350.00, 7000.00);

-- ============================================================================
-- 12. SUPPLIER PAYMENTS
-- ============================================================================
INSERT INTO Supplier_Payments (company_id, supplier_id, purchase_order_id, amount, payment_method, due_date, payment_date, status, created_at) VALUES
(@CompGlow, @SupMaybelline, @PO1, 32000.00, 'bank_transfer', '2026-02-20', '2026-02-18', 'Paid', '2026-01-20'),
(@CompGlow, @SupLoreal, @PO2, 28000.00, 'bank_transfer', '2026-02-22', '2026-02-20', 'Paid', '2026-01-22'),
(@CompGlow, @SupMAC, @PO3, 45600.00, 'check', '2026-02-25', '2026-02-24', 'Paid', '2026-01-25'),
(@CompGlow, @SupAlliance, @PO4, 21600.00, 'bank_transfer', '2026-02-28', '2026-02-26', 'Paid', '2026-01-28'),
(@CompGlow, @SupLuxe, @PO5, 18900.00, 'cash', '2026-03-01', '2026-02-28', 'Paid', '2026-02-01'),
(@CompGlow, @SupPhilBeauty, @PO6, 15200.00, 'bank_transfer', '2026-03-03', '2026-03-02', 'Paid', '2026-02-03'),
(@CompGlow, @SupPrime, @PO7, 12600.00, 'check', '2026-03-05', NULL, 'Unpaid', '2026-02-05'),
(@CompGlow, @SupNatura, @PO8, 19500.00, 'unassigned', '2026-03-28', NULL, 'Unpaid', '2026-02-28'),
(@CompGlow, @SupKBeauty, @PO9, 16800.00, 'bank_transfer', '2026-03-07', '2026-03-05', 'Paid', '2026-02-07');

-- ============================================================================
-- 13. CASH SESSIONS
-- ============================================================================
INSERT INTO Cash_Sessions (user_id, opening_cash, closing_cash, expected_closing, variance, opened_at, closed_at, status, verified_status, verified_by_name, verified_at) VALUES
(@UCashier1Glow, 5000.00, 18450.00, 18520.00, -70.00, '2026-02-01 08:00:00', '2026-02-01 17:00:00', 'closed', 'verified', 'Maria Angelica Santos', '2026-02-01 17:15:00'),
(@UCashier2Glow, 5000.00, 15890.00, 15890.00, 0.00, '2026-02-01 08:00:00', '2026-02-01 17:00:00', 'closed', 'verified', 'Maria Angelica Santos', '2026-02-01 17:20:00'),
(@UCashier1Glow, 5000.00, 22340.00, 22340.00, 0.00, '2026-02-03 08:00:00', '2026-02-03 17:00:00', 'closed', 'verified', 'Maria Angelica Santos', '2026-02-03 17:10:00'),
(@UCashier2Glow, 5000.00, 12780.00, 12850.00, -70.00, '2026-02-03 08:00:00', '2026-02-03 17:00:00', 'closed', 'verified', 'Maria Angelica Santos', '2026-02-03 17:15:00'),
(@UCashier1Glow, 5000.00, 19650.00, 19650.00, 0.00, '2026-02-05 08:00:00', '2026-02-05 17:00:00', 'closed', NULL, NULL, NULL),
(@UCashier2Glow, 5000.00, 16440.00, 16500.00, -60.00, '2026-02-05 08:00:00', '2026-02-05 17:00:00', 'closed', NULL, NULL, NULL),
(@UCashier1Glow, 5000.00, NULL, NULL, NULL, '2026-03-10 08:00:00', NULL, 'open', NULL, NULL, NULL),
(@UCashier2Glow, 5000.00, NULL, NULL, NULL, '2026-03-10 08:00:00', NULL, 'open', NULL, NULL, NULL);

-- ============================================================================
-- 14. SALES (35+ transactions across multiple dates)
-- ============================================================================
-- Day 1: Feb 1, 2026
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@CompGlow, @UCashier1Glow, 2298.00, 'CASH', '2026-02-01 09:15:00', 'completed'),
(@CompGlow, @UCashier1Glow, 1748.00, 'GCASH', '2026-02-01 10:30:00', 'completed'),
(@CompGlow, @UCashier2Glow, 4400.00, 'CARD', '2026-02-01 11:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 939.00, 'CASH', '2026-02-01 13:20:00', 'completed'),
(@CompGlow, @UCashier2Glow, 1648.00, 'CASH', '2026-02-01 14:45:00', 'completed'),
(@CompGlow, @UCashier1Glow, 3599.00, 'PAYMAYA', '2026-02-01 15:30:00', 'completed');

-- Day 2: Feb 3, 2026
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@CompGlow, @UCashier1Glow, 1598.00, 'CASH', '2026-02-03 09:00:00', 'completed'),
(@CompGlow, @UCashier2Glow, 2849.00, 'GCASH', '2026-02-03 09:45:00', 'completed'),
(@CompGlow, @UCashier1Glow, 5250.00, 'CARD', '2026-02-03 10:30:00', 'completed'),
(@CompGlow, @UCashier1Glow, 1189.00, 'CASH', '2026-02-03 12:15:00', 'completed'),
(@CompGlow, @UCashier2Glow, 2648.00, 'CASH', '2026-02-03 13:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 799.00, 'GCASH', '2026-02-03 14:30:00', 'completed'),
(@CompGlow, @UCashier2Glow, 1899.00, 'CASH', '2026-02-03 15:45:00', 'completed');

-- Day 3: Feb 5, 2026
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@CompGlow, @UCashier1Glow, 3448.00, 'CARD', '2026-02-05 09:30:00', 'completed'),
(@CompGlow, @UCashier2Glow, 1247.00, 'CASH', '2026-02-05 10:15:00', 'completed'),
(@CompGlow, @UCashier1Glow, 6400.00, 'GCASH', '2026-02-05 11:00:00', 'completed'),
(@CompGlow, @UCashier2Glow, 2098.00, 'CASH', '2026-02-05 12:30:00', 'completed'),
(@CompGlow, @UCashier1Glow, 4549.00, 'CARD', '2026-02-05 14:00:00', 'completed'),
(@CompGlow, @UCashier2Glow, 899.00, 'PAYMAYA', '2026-02-05 15:00:00', 'completed');

-- Day 4: Feb 7, 2026
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@CompGlow, @UCashier1Glow, 2797.00, 'CASH', '2026-02-07 09:15:00', 'completed'),
(@CompGlow, @UCashier2Glow, 1948.00, 'GCASH', '2026-02-07 10:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 3150.00, 'CASH', '2026-02-07 11:30:00', 'completed'),
(@CompGlow, @UCashier2Glow, 5450.00, 'CARD', '2026-02-07 13:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 1299.00, 'GCASH', '2026-02-07 14:45:00', 'completed');

-- Day 5: Feb 10-14, 2026 (Valentine's week rush)
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@CompGlow, @UCashier1Glow, 8500.00, 'CARD', '2026-02-10 10:00:00', 'completed'),
(@CompGlow, @UCashier2Glow, 6750.00, 'GCASH', '2026-02-10 11:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 4350.00, 'CASH', '2026-02-12 09:30:00', 'completed'),
(@CompGlow, @UCashier2Glow, 9200.00, 'CARD', '2026-02-14 10:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 12450.00, 'CARD', '2026-02-14 13:00:00', 'completed'),
(@CompGlow, @UCashier2Glow, 7899.00, 'GCASH', '2026-02-14 15:30:00', 'completed');

-- Recent March sales
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@CompGlow, @UCashier1Glow, 3299.00, 'CASH', '2026-03-01 09:00:00', 'completed'),
(@CompGlow, @UCashier2Glow, 2150.00, 'GCASH', '2026-03-03 10:30:00', 'completed'),
(@CompGlow, @UCashier1Glow, 5680.00, 'CARD', '2026-03-05 11:15:00', 'completed'),
(@CompGlow, @UCashier2Glow, 1899.00, 'CASH', '2026-03-07 14:00:00', 'completed'),
(@CompGlow, @UCashier1Glow, 4250.00, 'GCASH', '2026-03-09 10:00:00', 'completed');

-- Grab sale IDs (sequential from first insert)
DECLARE @SaleFirst INT = (SELECT MIN(sale_id) FROM Sales WHERE company_id = @CompGlow);

-- ============================================================================
-- 15. SALE ITEMS (detailed line items for each sale)
-- ============================================================================
-- Sale 1: Lipstick combo purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst, @P1, 2, 549.00),   -- 2x SuperStay Matte Ink
(@SaleFirst, @P4, 1, 450.00),   -- 1x NYX Soft Matte Lip Cream
(@SaleFirst, @P5, 1, 399.00);   -- 1x Happy Skin Lip Mallow

-- Sale 2: Foundation + skincare
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+1, @P7, 1, 499.00),  -- 1x Fit Me Foundation
(@SaleFirst+1, @P13, 2, 390.00), -- 2x Niacinamide Serum
(@SaleFirst+1, @P12, 1, 350.00); -- 1x NYX Epic Ink Liner

-- Sale 3: Premium MAC purchase (card)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+2, @P2, 2, 1250.00), -- 2x MAC Ruby Woo
(@SaleFirst+2, @P9, 1, 2150.00); -- 1x MAC Studio Fix

-- Sale 4: Everyday essentials
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+3, @P13, 1, 390.00), -- 1x Niacinamide
(@SaleFirst+3, @P14, 1, 549.00); -- 1x Cetaphil Cleanser

-- Sale 5: Body care run
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+4, @P21, 2, 349.00), -- 2x Nivea Lotion
(@SaleFirst+4, @P22, 1, 289.00), -- 1x Dove Body Wash
(@SaleFirst+4, @P18, 1, 349.00); -- 1x Pantene Total Damage Care

-- Sale 6: Fragrance + blush
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+5, @P20, 2, 899.00),  -- 2x VS Bombshell Mist
(@SaleFirst+5, @P27, 1, 1150.00); -- 1x Fenty Cheeks Out Blush

-- Sale 7: Skincare routine purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+6, @P15, 1, 799.00), -- 1x Neutrogena Hydro Boost
(@SaleFirst+6, @P13, 1, 390.00); -- 1x Niacinamide

-- Sale 8: Premium blush + lips
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+7, @P26, 1, 1650.00), -- 1x Benefit Blush
(@SaleFirst+7, @P8, 1, 699.00),   -- 1x L'Oreal True Match
(@SaleFirst+7, @P3, 1, 499.00);   -- 1x Revlon Lipstick

-- Sale 9: High-end foundation combo (card)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+8, @P10, 1, 2100.00), -- 1x Fenty Pro Filt'r
(@SaleFirst+8, @P9, 1, 2150.00),  -- 1x MAC Studio Fix
(@SaleFirst+8, @P6, 1, 950.00);   -- 1x Fenty Gloss Bomb

-- Sale 10: Quick purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+9, @P13, 2, 390.00),  -- 2x Niacinamide Serum
(@SaleFirst+9, @P5, 1, 399.00);   -- 1x Happy Skin Lip Mallow

-- Sale 11: Hair & body care
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+10, @P18, 3, 349.00),  -- 3x Pantene
(@SaleFirst+10, @P22, 2, 289.00),  -- 2x Dove Body Wash
(@SaleFirst+10, @P21, 2, 349.00);  -- 2x Nivea Lotion

-- Sale 12: Quick skincare
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+11, @P15, 1, 799.00); -- 1x Neutrogena

-- Sale 13: Multiple skincare + beauty
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+12, @P20, 1, 899.00),  -- 1x VS Bombshell
(@SaleFirst+12, @P6, 1, 950.00);   -- 1x Fenty Gloss Bomb

-- Sale 14: Premium eye + foundation
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+13, @P7, 2, 499.00),  -- 2x Fit Me Foundation
(@SaleFirst+13, @P11, 2, 449.00), -- 2x Lash Sensational Mascara
(@SaleFirst+13, @P1, 2, 549.00);  -- 2x SuperStay Matte Ink

-- Sale 15: Quick lip purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+14, @P4, 1, 450.00),  -- 1x NYX Lip Cream
(@SaleFirst+14, @P3, 1, 499.00),  -- 1x Revlon Lipstick
(@SaleFirst+14, @P29, 1, 279.00); -- 1x Nivea Men Face Wash

-- Sale 16: Big skincare haul (GCash)
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+15, @P16, 2, 1299.00), -- 2x Olay Regenerist
(@SaleFirst+15, @P25, 2, 890.00),  -- 2x Glossier Milky Jelly
(@SaleFirst+15, @P14, 2, 549.00);  -- 2x Cetaphil Cleanser

-- Sale 17: Sun care + daily makeup
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+16, @P23, 1, 749.00),  -- 1x Neutrogena SPF70
(@SaleFirst+16, @P28, 1, 599.00),  -- 1x L'Oreal UV Defender
(@SaleFirst+16, @P7, 1, 499.00);   -- 1x Fit Me Foundation

-- Sale 18: Eye + tools
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+17, @P11, 3, 449.00), -- 3x Mascara
(@SaleFirst+17, @P12, 3, 350.00), -- 3x NYX Liner
(@SaleFirst+17, @P17, 2, 450.00); -- 2x NYX Blush

-- Sale 19: Quick nail + lip
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+18, @P19, 1, 650.00); -- 1x OPI Infinite Shine

-- Valentine's Sale 20: Romantic gift set
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+19, @P2, 1, 1250.00),  -- 1x MAC Ruby Woo
(@SaleFirst+19, @P6, 2, 950.00),   -- 2x Fenty Gloss Bomb
(@SaleFirst+19, @P20, 3, 899.00),  -- 3x VS Bombshell
(@SaleFirst+19, @P24, 2, 799.00);  -- 2x Cherry Blossom Mist

-- Valentine's Sale 21
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+20, @P26, 2, 1650.00), -- 2x Benefit Blush
(@SaleFirst+20, @P27, 1, 1150.00), -- 1x Fenty Blush
(@SaleFirst+20, @P1, 3, 549.00);   -- 3x SuperStay Matte

-- Valentine's Sale 22
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+21, @P7, 3, 499.00),   -- 3x Fit Me
(@SaleFirst+21, @P11, 3, 449.00),  -- 3x Mascara
(@SaleFirst+21, @P4, 2, 450.00);   -- 2x NYX Lip Cream

-- Valentine's Sale 23: Big card purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+22, @P10, 2, 2100.00), -- 2x Fenty Pro Filt'r
(@SaleFirst+22, @P9, 1, 2150.00),  -- 1x MAC Studio Fix
(@SaleFirst+22, @P16, 1, 1299.00), -- 1x Olay Regenerist
(@SaleFirst+22, @P25, 1, 890.00);  -- 1x Glossier MJ

-- Valentine's Sale 24: Mega V-Day purchase
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+23, @P2, 3, 1250.00),  -- 3x MAC Ruby Woo
(@SaleFirst+23, @P20, 4, 899.00),  -- 4x VS Bombshell
(@SaleFirst+23, @P6, 3, 950.00),   -- 3x Fenty Gloss Bomb
(@SaleFirst+23, @P26, 1, 1650.00); -- 1x Benefit Blush

-- Valentine's Sale 25: Gift bundles GCash
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+24, @P24, 4, 799.00),  -- 4x Cherry Blossom Mist
(@SaleFirst+24, @P21, 4, 349.00),  -- 4x Nivea Lotion
(@SaleFirst+24, @P22, 4, 289.00),  -- 4x Dove Body Wash
(@SaleFirst+24, @P18, 3, 349.00);  -- 3x Pantene

-- March sales items
INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+25, @P13, 3, 390.00),  -- 3x Niacinamide
(@SaleFirst+25, @P14, 2, 549.00),  -- 2x Cetaphil
(@SaleFirst+25, @P4, 1, 450.00);   -- 1x NYX Lip

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+26, @P15, 1, 799.00),  -- 1x Neutrogena
(@SaleFirst+26, @P1, 1, 549.00),   -- 1x SuperStay
(@SaleFirst+26, @P29, 1, 279.00);  -- 1x Nivea Men

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+27, @P10, 1, 2100.00), -- 1x Fenty Pro Filt'r
(@SaleFirst+27, @P9, 1, 2150.00),  -- 1x MAC Studio Fix
(@SaleFirst+27, @P2, 1, 1250.00);  -- 1x MAC Ruby Woo

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+28, @P20, 1, 899.00),  -- 1x VS Mist
(@SaleFirst+28, @P24, 1, 799.00);  -- 1x Cherry Blossom

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@SaleFirst+29, @P16, 2, 1299.00), -- 2x Olay Regenerist
(@SaleFirst+29, @P15, 1, 799.00),  -- 1x Neutrogena
(@SaleFirst+29, @P23, 1, 749.00);  -- 1x SPF70

-- ============================================================================
-- 16. REFUNDS
-- ============================================================================
INSERT INTO Refunds (sale_id, amount, reason, status, approved_by, created_at) VALUES
(@SaleFirst+3, 549.00, 'Customer returned Cetaphil Cleanser – wrong product purchased', 'approved', @UManagerGlow, '2026-02-02 09:00:00'),
(@SaleFirst+7, 699.00, 'L''Oreal True Match shade mismatch – customer exchanged', 'approved', @UManagerGlow, '2026-02-04 10:30:00'),
(@SaleFirst+9, 399.00, 'Happy Skin Lip Mallow – allergic reaction reported', 'approved', @UOwnerGlow, '2026-02-04 14:00:00'),
(@SaleFirst+14, 279.00, 'Nivea Men Face Wash – purchased by mistake', 'pending', NULL, '2026-02-06 11:00:00'),
(@SaleFirst+18, 650.00, 'OPI nail polish color not as expected', 'rejected', @UManagerGlow, '2026-02-06 15:00:00'),
(@SaleFirst+20, 1150.00, 'Fenty Blush shade too dark for customer', 'approved', @UManagerGlow, '2026-02-15 09:00:00');

-- ============================================================================
-- 17. INVENTORY MOVEMENTS (Stock tracking)
-- ============================================================================
-- Stock-in from PO receipts
INSERT INTO Inventory_Movements (product_id, quantity_change, movement_type, reference_type, reference_id, created_by, created_at) VALUES
(@P1, 50, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO1 AS NVARCHAR(50)), @UManagerGlow, '2026-01-22 09:00:00'),
(@P7, 40, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO1 AS NVARCHAR(50)), @UManagerGlow, '2026-01-22 09:00:00'),
(@P11, 20, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO1 AS NVARCHAR(50)), @UManagerGlow, '2026-01-22 09:05:00'),
(@P8, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO2 AS NVARCHAR(50)), @UManagerGlow, '2026-01-24 10:00:00'),
(@P28, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO2 AS NVARCHAR(50)), @UManagerGlow, '2026-01-24 10:00:00'),
(@P2, 20, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO3 AS NVARCHAR(50)), @UManagerGlow, '2026-01-27 11:00:00'),
(@P9, 15, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO3 AS NVARCHAR(50)), @UManagerGlow, '2026-01-27 11:05:00'),
(@P13, 60, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO4 AS NVARCHAR(50)), @UManagerGlow, '2026-01-30 09:00:00'),
(@P14, 40, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO4 AS NVARCHAR(50)), @UManagerGlow, '2026-01-30 09:05:00'),
(@P20, 25, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO5 AS NVARCHAR(50)), @UManagerGlow, '2026-02-02 10:00:00'),
(@P21, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO5 AS NVARCHAR(50)), @UManagerGlow, '2026-02-02 10:05:00'),
(@P22, 25, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO5 AS NVARCHAR(50)), @UManagerGlow, '2026-02-02 10:10:00'),
(@P18, 40, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO6 AS NVARCHAR(50)), @UManagerGlow, '2026-02-04 09:00:00'),
(@P19, 30, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO7 AS NVARCHAR(50)), @UManagerGlow, '2026-02-06 14:30:00'),
(@P13, 40, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO9 AS NVARCHAR(50)), @UManagerGlow, '2026-02-09 09:00:00'),
(@P15, 20, 'STOCK_IN', 'PURCHASE_ORDER', CAST(@PO9 AS NVARCHAR(50)), @UManagerGlow, '2026-02-09 09:05:00');

-- Manual adjustments (damage, expiry, etc.)
INSERT INTO Inventory_Movements (product_id, quantity_change, movement_type, reference_type, reference_id, created_by, created_at) VALUES
(@P3, -2, 'ADJUSTMENT', NULL, NULL, @UManagerGlow, '2026-02-05 16:00:00'),   -- 2 Revlon lipsticks damaged
(@P11, -3, 'ADJUSTMENT', NULL, NULL, @UManagerGlow, '2026-02-10 08:30:00'),   -- 3 mascaras near expiry disposed
(@P4, -1, 'ADJUSTMENT', NULL, NULL, @UManagerGlow, '2026-02-15 17:00:00'),    -- 1 NYX lip cream tester used
(@P21, -5, 'ADJUSTMENT', NULL, NULL, @UManagerGlow, '2026-02-20 09:00:00');   -- 5 lotions damaged in storage

-- Refund stock-ins
INSERT INTO Inventory_Movements (product_id, quantity_change, movement_type, reference_type, reference_id, created_by, created_at) VALUES
(@P14, 1, 'STOCK_IN', 'SALE_REFUND', CAST(@SaleFirst+3 AS NVARCHAR(50)), @UManagerGlow, '2026-02-02 09:15:00'),
(@P8, 1, 'STOCK_IN', 'SALE_REFUND', CAST(@SaleFirst+7 AS NVARCHAR(50)), @UManagerGlow, '2026-02-04 10:45:00');

-- ============================================================================
-- 18. EXPENSES (Beauty Store Operating Costs)
-- ============================================================================
INSERT INTO Expenses (company_id, expense_date, category, description, amount, payment_method, receipt_attached, receipt_url, status, created_by, created_at) VALUES
(@CompGlow, '2026-01-20', 'Rent', 'Monthly store rental – Ayala Malls Manila Bay', 85000.00, 'check', 1, NULL, 'paid', @UOwnerGlow, '2026-01-20'),
(@CompGlow, '2026-01-22', 'Utilities', 'January electricity bill – Meralco', 12500.00, 'cash', 1, NULL, 'paid', @UAccountingGlow, '2026-01-22'),
(@CompGlow, '2026-01-25', 'Utilities', 'January water bill – Manila Water', 3200.00, 'cash', 0, NULL, 'paid', @UAccountingGlow, '2026-01-25'),
(@CompGlow, '2026-01-28', 'Supplies', 'Receipt paper rolls (50 pcs) for POS', 2500.00, 'cash', 1, NULL, 'paid', @UManagerGlow, '2026-01-28'),
(@CompGlow, '2026-01-30', 'Supplies', 'Paper bags & tissue wrappers (branded)', 8500.00, 'cash', 1, NULL, 'paid', @UManagerGlow, '2026-01-30'),
(@CompGlow, '2026-02-01', 'Maintenance', 'AC maintenance – store cooling system', 5500.00, 'cash', 1, NULL, 'paid', @UManagerGlow, '2026-02-01'),
(@CompGlow, '2026-02-03', 'Marketing', 'Facebook/IG ads – Valentine''s promo', 15000.00, 'cash', 0, NULL, 'paid', @UOwnerGlow, '2026-02-03'),
(@CompGlow, '2026-02-05', 'Supplies', 'Display stands & product testers', 6800.00, 'cash', 1, NULL, 'paid', @UManagerGlow, '2026-02-05'),
(@CompGlow, '2026-02-10', 'Marketing', 'Valentine''s Day printed banners & decor', 8200.00, 'cash', 1, NULL, 'paid', @UOwnerGlow, '2026-02-10'),
(@CompGlow, '2026-02-14', 'Salary', 'Valentine''s Day overtime pay – 4 staff', 4800.00, 'cash', 0, NULL, 'paid', @UAccountingGlow, '2026-02-14'),
(@CompGlow, '2026-02-18', 'Internet', 'Globe Business internet – monthly', 3999.00, 'cash', 1, NULL, 'paid', @UAccountingGlow, '2026-02-18'),
(@CompGlow, '2026-02-20', 'Rent', 'February store rental – Ayala Malls', 85000.00, 'check', 1, NULL, 'paid', @UOwnerGlow, '2026-02-20'),
(@CompGlow, '2026-02-25', 'Insurance', 'Monthly business insurance premium', 12000.00, 'check', 1, NULL, 'paid', @UAccountingGlow, '2026-02-25'),
(@CompGlow, '2026-03-01', 'Supplies', 'Cleaning supplies for store', 1800.00, 'cash', 0, NULL, 'paid', @UManagerGlow, '2026-03-01'),
(@CompGlow, '2026-03-05', 'Maintenance', 'LED light replacement – display area', 3500.00, 'cash', 1, NULL, 'pending', @UManagerGlow, '2026-03-05');

-- ============================================================================
-- 19. PETTY CASH FUND
-- ============================================================================
INSERT INTO Petty_Cash_Fund (company_id, current_balance, fund_ceiling, updated_at) VALUES
(@CompGlow, 8500.00, 25000.00, GETDATE());

-- ============================================================================
-- 20. PETTY CASH TRANSACTIONS
-- ============================================================================
INSERT INTO Petty_Cash_Transactions (company_id, transaction_date, description, amount, type, requested_by, status, approved_by, created_at, receipt_url) VALUES
(@CompGlow, '2026-01-20', 'Initial petty cash fund setup', 25000.00, 'Replenished', @UOwnerGlow, 'approved', @UOwnerGlow, '2026-01-20', NULL),
(@CompGlow, '2026-01-25', 'Emergency store cleaning supplies', 1200.00, 'Expense', @UManagerGlow, 'approved', @UOwnerGlow, '2026-01-25', NULL),
(@CompGlow, '2026-01-28', 'Rider tip for urgent delivery pickup', 500.00, 'Expense', @UCashier1Glow, 'approved', @UManagerGlow, '2026-01-28', NULL),
(@CompGlow, '2026-02-01', 'Staff lunch – inventory count day', 2500.00, 'Expense', @UManagerGlow, 'approved', @UOwnerGlow, '2026-02-01', NULL),
(@CompGlow, '2026-02-05', 'Product display minor repairs', 1800.00, 'Expense', @UManagerGlow, 'approved', @UOwnerGlow, '2026-02-05', NULL),
(@CompGlow, '2026-02-10', 'Valentine''s Day gift wrapping materials', 3500.00, 'Expense', @UCashier2Glow, 'approved', @UManagerGlow, '2026-02-10', NULL),
(@CompGlow, '2026-02-14', 'Emergency tissue & bag restock', 800.00, 'Expense', @UCashier1Glow, 'approved', @UManagerGlow, '2026-02-14', NULL),
(@CompGlow, '2026-02-20', 'Petty cash replenishment', 10000.00, 'Replenished', @UOwnerGlow, 'approved', @UOwnerGlow, '2026-02-20', NULL),
(@CompGlow, '2026-02-25', 'Transportation for bank deposit', 700.00, 'Expense', @UAccountingGlow, 'approved', @UManagerGlow, '2026-02-25', NULL),
(@CompGlow, '2026-03-01', 'Office supplies – stapler, pens, tape', 1500.00, 'Expense', @UManagerGlow, 'approved', @UOwnerGlow, '2026-03-01', NULL),
(@CompGlow, '2026-03-05', 'Emergency product packaging bags', 2200.00, 'Expense', @UCashier1Glow, 'pending', NULL, '2026-03-05', NULL),
(@CompGlow, '2026-03-08', 'Grab fare for supplier visit', 350.00, 'Expense', @UManagerGlow, 'rejected', @UOwnerGlow, '2026-03-08', NULL);

-- ============================================================================
-- 21. ACCOUNTING TRANSACTIONS (Cash Flow Audit Trail)
-- ============================================================================
INSERT INTO Accounting_Transactions (company_id, reference_type, reference_id, amount, transaction_type, status, created_at, description, justification, authorized_by) VALUES
(@CompGlow, 'cash_flow', 1, 50000.00, 'Cash In', 'approved', '2026-01-15 08:00:00', 'Initial capital injection for store opening', 'Store setup fund from owner', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 2, 85000.00, 'Cash Out', 'approved', '2026-01-20 09:00:00', 'January store rental payment – Ayala Malls', 'Monthly lease obligation', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 3, 32000.00, 'Cash Out', 'approved', '2026-01-22 10:00:00', 'Payment to Maybelline PH Distributor – PO#1', 'Lipstick & foundation restock', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 4, 28000.00, 'Cash Out', 'approved', '2026-01-24 11:00:00', 'Payment to L''Oréal Philippines – PO#2', 'Foundation & hair serum restock', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 5, 45600.00, 'Cash Out', 'approved', '2026-01-27 09:00:00', 'Payment to MAC Cosmetics Manila – PO#3', 'Premium MAC product restock', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 6, 25000.00, 'Cash In', 'approved', '2026-02-01 08:00:00', 'Additional working capital – February', 'Monthly capital replenishment', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 7, 15000.00, 'Cash Out', 'approved', '2026-02-03 10:00:00', 'Valentine''s Day marketing campaign spend', 'Social media ad budget approved', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 8, 85000.00, 'Cash Out', 'approved', '2026-02-20 09:00:00', 'February store rental payment', 'Monthly lease obligation', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 9, 12000.00, 'Cash Out', 'approved', '2026-02-25 10:00:00', 'Business insurance premium – February', 'Monthly insurance obligation', 'Diana Rose Garcia'),
(@CompGlow, 'cash_flow', 10, 30000.00, 'Cash In', 'approved', '2026-03-01 08:00:00', 'March working capital allocation', 'Monthly capital replenishment', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 11, 15200.00, 'Cash Out', 'approved', '2026-03-02 09:00:00', 'Payment to PhilBeauty Wholesale – PO#6', 'Hair care products supplier payment', 'Diana Rose Garcia'),
(@CompGlow, 'cash_flow', 12, 16800.00, 'Cash Out', 'approved', '2026-03-05 10:00:00', 'Payment to K-Beauty Imports – PO#9', 'Skincare serum restock payment', 'Diana Rose Garcia'),
(@CompGlow, 'cash_flow', 13, 5000.00, 'Cash In', 'approved', '2026-03-07 08:00:00', 'Emergency petty cash top-up', 'Approved by owner for operational needs', 'Jackie Claire Poledo'),
(@CompGlow, 'cash_flow', 14, 3500.00, 'Cash Out', 'pending', '2026-03-08 14:00:00', 'LED light replacement quote – pending approval', 'Store maintenance – awaiting owner sign-off', NULL),
(@CompGlow, 'cash_flow', 15, 10000.00, 'Cash In', 'approved', '2026-03-09 08:00:00', 'Owner additional operational fund', 'For March supplier payments', 'Jackie Claire Poledo');

-- ============================================================================
-- 22. PERMISSION REQUESTS
-- ============================================================================
INSERT INTO Permission_Requests (company_id, requested_by, request_type, status, notes, created_at) VALUES
(@CompGlow, @UCashier1Glow, 'profile_update', 'approved', 'Request to update contact number – new SIM', '2026-01-20 09:00:00'),
(@CompGlow, @UCashier2Glow, 'discount_request', 'approved', 'Requesting 10% senior citizen discount for customer', '2026-02-01 13:00:00'),
(@CompGlow, @UManagerGlow, 'price_change', 'approved', 'Adjust SuperStay Matte Ink price from P549 to P499 for Valentine''s promo', '2026-02-08 10:00:00'),
(@CompGlow, @UCashier1Glow, 'refund', 'approved', 'Customer returned Cetaphil – wrong product', '2026-02-02 09:00:00'),
(@CompGlow, @UCashier2Glow, 'discount_request', 'rejected', 'Requested 20% discount – exceeds allowed 15% maximum', '2026-02-05 14:00:00'),
(@CompGlow, @UManagerGlow, 'store_update', 'approved', 'Update store address from old unit to new expanded unit', '2026-02-15 11:00:00'),
(@CompGlow, @UCashier1Glow, 'void', 'pending', 'Wrong item scanned – need to void Sale #' + CAST(@SaleFirst+14 AS NVARCHAR), '2026-02-06 10:00:00'),
(@CompGlow, @UAccountingGlow, 'profile_update', 'approved', 'Update email address – company domain change', '2026-02-20 09:30:00'),
(@CompGlow, @UManagerGlow, 'price_change', 'pending', 'Review Fenty Gloss Bomb pricing – competitor undercut', '2026-03-05 10:00:00'),
(@CompGlow, @UCashier2Glow, 'refund', 'pending', 'Customer wants to return VS Bombshell – wrong scent', '2026-03-08 14:00:00');

-- ============================================================================
-- 23. SUPPLIER REQUESTS (New supplier onboarding)
-- ============================================================================
INSERT INTO Supplier_Requests (company_id, requested_by, supplier_name, contact_info, address, reason, status, reviewed_by, reviewed_at, notes, created_at) VALUES
(@CompGlow, @UManagerGlow, 'Sephora PH Wholesale', 'wholesale@sephoraph.com', '2F Bonifacio High Street, BGC, Taguig', 'Want to add premium Sephora Collection products to lineup', 'approved', @UOwnerGlow, '2026-02-03 10:00:00', 'Approved – will expand premium product range', '2026-02-01 09:00:00'),
(@CompGlow, @UManagerGlow, 'Korean Beauty Direct', 'kbeauty@direct.kr', '15F Rockwell, Makati City', 'Source trending K-beauty skincare items at wholesale', 'approved', @UOwnerGlow, '2026-02-10 11:00:00', 'Good fit for our skincare expansion', '2026-02-08 14:00:00'),
(@CompGlow, @UCashier1Glow, 'LocalGlow Organics', 'hello@localglow.ph', '88 Maginhawa St., QC', 'Customer demand for organic/local beauty products', 'pending', NULL, NULL, NULL, '2026-02-20 09:00:00'),
(@CompGlow, @UManagerGlow, 'Colourette Cosmetics', 'partner@colourette.ph', 'Unit 5, Pasig Blvd., Pasig City', 'Local PH brand – high demand colourtint', 'approved', @UOwnerGlow, '2026-03-02 09:00:00', 'Perfect for our Filipino-made brand section', '2026-02-28 15:00:00'),
(@CompGlow, @UManagerGlow, 'Unknown Supplier Co.', 'test@unknown.com', 'No address', 'Testing supplier request flow', 'rejected', @UOwnerGlow, '2026-03-01 10:00:00', 'Rejected – incomplete supplier info', '2026-02-27 16:00:00');

-- ============================================================================
-- 24. AUDIT LOGS (Activity tracking for beauty store operations)
-- ============================================================================
INSERT INTO Audit_Logs (user_id, company_id, module_name, submodule_name, action_type, reference_id, details, created_at) VALUES
-- User management logs
(@UOwnerGlow, @CompGlow, 'User Management', 'Users', 'create', @UManagerGlow, 'Created manager account for Maria Angelica Santos', '2026-01-16 08:00:00'),
(@UOwnerGlow, @CompGlow, 'User Management', 'Users', 'create', @UCashier1Glow, 'Created cashier account for Alyssa Mae Reyes', '2026-01-16 08:05:00'),
(@UOwnerGlow, @CompGlow, 'User Management', 'Users', 'create', @UCashier2Glow, 'Created cashier account for Patricia Joy Cruz', '2026-01-17 08:00:00'),
(@UOwnerGlow, @CompGlow, 'User Management', 'Users', 'create', @UAccountingGlow, 'Created accounting account for Diana Rose Garcia', '2026-01-17 08:05:00'),

-- Inventory logs
(@UManagerGlow, @CompGlow, 'Inventory', 'Products', 'create', @P1, 'Added new product: SuperStay Matte Ink Liquid Lip', '2026-01-18 09:00:00'),
(@UManagerGlow, @CompGlow, 'Inventory', 'Products', 'create', @P2, 'Added new product: MAC Retro Matte Lipstick Ruby Woo', '2026-01-18 09:05:00'),
(@UManagerGlow, @CompGlow, 'Inventory', 'Products', 'create', @P7, 'Added new product: Fit Me Matte Foundation 128', '2026-01-18 09:10:00'),
(@UManagerGlow, @CompGlow, 'Inventory', 'Products', 'update', @P1, 'Updated stock: SuperStay Matte Ink +50 units from PO', '2026-01-22 09:00:00'),
(@UManagerGlow, @CompGlow, 'Inventory', 'Products', 'update', @P3, 'Adjusted stock: 2 Revlon lipsticks damaged – disposed', '2026-02-05 16:00:00'),

-- Purchase order logs
(@UManagerGlow, @CompGlow, 'Purchases', 'Purchase Orders', 'create', @PO1, 'Created PO for Maybelline PH Distributor – P32,000', '2026-01-20 09:00:00'),
(@UManagerGlow, @CompGlow, 'Purchases', 'Purchase Orders', 'update', @PO1, 'Marked PO as received – items verified and stocked', '2026-01-22 09:00:00'),
(@UOwnerGlow, @CompGlow, 'Purchases', 'Purchase Orders', 'create', @PO3, 'Created PO for MAC Cosmetics Manila – P45,600', '2026-01-25 11:00:00'),
(@UOwnerGlow, @CompGlow, 'Purchases', 'Purchase Orders', 'update', @PO10, 'Cancelled PO for Estée Lauder – budget reallocated', '2026-02-12 10:00:00'),

-- Sales logs
(@UCashier1Glow, @CompGlow, 'Sales', 'Transactions', 'create', @SaleFirst, 'Processed sale – P2,298 (CASH) – 4 lip products', '2026-02-01 09:15:00'),
(@UCashier1Glow, @CompGlow, 'Sales', 'Transactions', 'create', @SaleFirst+8, 'Processed sale – P5,250 (CARD) – premium foundations', '2026-02-03 10:30:00'),
(@UCashier2Glow, @CompGlow, 'Sales', 'Transactions', 'create', @SaleFirst+22, 'Processed Valentine''s mega sale – P9,200 (CARD)', '2026-02-14 10:00:00'),

-- Refund logs
(@UManagerGlow, @CompGlow, 'Sales', 'Refunds', 'create', NULL, 'Approved refund P549 – Cetaphil Cleanser wrong product', '2026-02-02 09:00:00'),
(@UOwnerGlow, @CompGlow, 'Sales', 'Refunds', 'create', NULL, 'Approved refund P399 – Happy Skin allergic reaction', '2026-02-04 14:00:00'),

-- Cash session logs
(@UCashier1Glow, @CompGlow, 'Cash Management', 'Cash Sessions', 'create', NULL, 'Opened cash drawer – P5,000 opening balance', '2026-02-01 08:00:00'),
(@UCashier1Glow, @CompGlow, 'Cash Management', 'Cash Sessions', 'update', NULL, 'Closed cash drawer – P18,450 closing (-P70 variance)', '2026-02-01 17:00:00'),

-- Accounting logs
(@UAccountingGlow, @CompGlow, 'Accounting', 'Cash Flow', 'create', NULL, 'Recorded February rental payment – P85,000', '2026-02-20 09:00:00'),
(@UAccountingGlow, @CompGlow, 'Accounting', 'Expenses', 'create', NULL, 'Recorded insurance premium – P12,000', '2026-02-25 10:00:00'),

-- Permission request logs
(@UManagerGlow, @CompGlow, 'Permissions', 'Requests', 'update', NULL, 'Approved discount request from Patricia Joy Cruz', '2026-02-01 13:15:00'),
(@UOwnerGlow, @CompGlow, 'Permissions', 'Requests', 'update', NULL, 'Approved price change: SuperStay Matte Ink promo price', '2026-02-08 10:30:00'),

-- Settings logs
(@UOwnerGlow, @CompGlow, 'Settings', 'Company', 'update', NULL, 'Updated receipt footer message', '2026-01-15 10:00:00'),
(@UOwnerGlow, @CompGlow, 'Settings', 'Company', 'update', NULL, 'Updated company tax rate to 12%', '2026-01-15 10:05:00');

-- ============================================================================
-- COMMIT (Companies 2-4 seeder)
-- ============================================================================
COMMIT TRANSACTION;
PRINT '=========================================================';
PRINT 'Companies 2-4 Seeder completed successfully!';
PRINT '=========================================================';

END TRY
BEGIN CATCH
    ROLLBACK TRANSACTION;
    PRINT 'ERROR: Companies 2-4 Seeder failed!';
    PRINT 'Error Number: ' + CAST(ERROR_NUMBER() AS NVARCHAR(10));
    PRINT 'Error Message: ' + ERROR_MESSAGE();
    PRINT 'Error Line: ' + CAST(ERROR_LINE() AS NVARCHAR(10));
END CATCH;

GO

-- ============================================================================
-- ============================================================================
--  COMPANY ID 1 — EXISTING COMPANY DATA SEED
--  (The company that already exists in your database)
--  This section can be run INDEPENDENTLY in SSMS.
-- ============================================================================
-- ============================================================================

SET NOCOUNT ON;
BEGIN TRANSACTION;
BEGIN TRY

-- Re-declare shared variables so this section can run standalone
DECLARE @DemoHash NVARCHAR(255) = '$2a$11$K8ZnA5XvY2QwT9mR3oL1CuJdP7bNfE4hGsIwMV0eTkxQpO6rSyHa.';
DECLARE @C1 INT = 1;  -- Your existing company_id 1

-- Insert Company Settings if not already present
IF NOT EXISTS (SELECT 1 FROM Company_Settings WHERE company_id = @C1)
INSERT INTO Company_Settings (company_id, tax_rate, receipt_footer, currency, timezone, updated_at)
VALUES (@C1, 12.00, 'Thank you for shopping with us! Your beauty, our priority.', 'PHP', 'Asia/Manila', GETDATE());

-- Subscription for Company 1 (if none exists)
DECLARE @PlanEnterprise INT = (SELECT plan_id FROM Subscription_Plans WHERE plan_name = 'Enterprise');
IF NOT EXISTS (SELECT 1 FROM Subscriptions WHERE company_id = @C1)
INSERT INTO Subscriptions (company_id, plan_id, start_date, end_date, payment_method, status)
VALUES (@C1, @PlanEnterprise, '2026-01-01', '2026-01-31', 'paypal', 'active');

-- ============================================================================
-- C1 USERS (skip if company already has users with these roles)
-- ============================================================================
IF NOT EXISTS (SELECT 1 FROM Users WHERE company_id = @C1 AND role = 'owner')
INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at)
VALUES (@C1, 'Sophia Anne Rivera', 'sophia@posera.ph', '09190001001', @DemoHash, 'owner', 1, '2026-01-01');

IF NOT EXISTS (SELECT 1 FROM Users WHERE company_id = @C1 AND role = 'manager')
INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at)
VALUES (@C1, 'Katrina Joy Navarro', 'katrina@posera.ph', '09190001002', @DemoHash, 'manager', 1, '2026-01-02');

IF NOT EXISTS (SELECT 1 FROM Users WHERE company_id = @C1 AND role = 'cashier')
BEGIN
    INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at) VALUES
    (@C1, 'Mariel Faith Gonzales', 'mariel@posera.ph', '09190001003', @DemoHash, 'cashier', 1, '2026-01-02'),
    (@C1, 'Angela Mae Bautista', 'angela@posera.ph', '09190001004', @DemoHash, 'cashier', 1, '2026-01-03');
END

IF NOT EXISTS (SELECT 1 FROM Users WHERE company_id = @C1 AND role = 'accounting')
INSERT INTO Users (company_id, full_name, email, contact_number, password_hash, role, is_active, created_at)
VALUES (@C1, 'Christine Rose Santos', 'christine@posera.ph', '09190001005', @DemoHash, 'accounting', 1, '2026-01-03');

-- Grab Company 1 user IDs (pick the first of each role in case they already had them)
DECLARE @C1Owner INT    = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'owner');
DECLARE @C1Manager INT  = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'manager');
DECLARE @C1Cashier1 INT = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'cashier' ORDER BY user_id ASC);
DECLARE @C1Cashier2 INT = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'cashier' ORDER BY user_id DESC);
DECLARE @C1Acct INT     = (SELECT TOP 1 user_id FROM Users WHERE company_id = @C1 AND role = 'accounting');
-- If only one cashier, reuse it
IF @C1Cashier2 = @C1Cashier1 SET @C1Cashier2 = @C1Cashier1;

-- ============================================================================
-- C1 CATEGORIES (Beauty & Cosmetics)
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
-- C1 BRANDS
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
-- C1 SUPPLIERS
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
-- C1 PRODUCTS (35 Beauty & Cosmetics Products)
-- ============================================================================
INSERT INTO Products (company_id, category_id, brand_id, product_name, cost_price, selling_price, expiry_date, current_stock, min_level, status, image_url) VALUES
-- Lip Makeup (6 products)
(@C1, @C1CatLip, @C1BrMaybelline, 'SuperStay Vinyl Ink Liquid Lip', 290.00, 499.00, '2027-06-30', 75, 15, 'active', NULL),
(@C1, @C1CatLip, @C1BrMAC, 'MAC Matte Lipstick Velvet Teddy', 620.00, 1350.00, '2027-12-31', 35, 8, 'active', NULL),
(@C1, @C1CatLip, @C1BrColourette, 'Colourette Colourtint Fresh', 130.00, 249.00, '2027-08-31', 90, 20, 'active', NULL),
(@C1, @C1CatLip, @C1BrHappySkin, 'Happy Skin Kissproof Matte', 200.00, 399.00, '2027-09-30', 60, 12, 'active', NULL),
(@C1, @C1CatLip, @C1BrNYX, 'NYX Lip Lingerie Push-Up', 220.00, 399.00, '2027-07-31', 55, 10, 'active', NULL),
(@C1, @C1CatLip, @C1BrFenty, 'Fenty Icon Refillable Lipstick', 500.00, 1100.00, '2027-11-30', 25, 5, 'active', NULL),

-- Face Base & Foundation (5 products)
(@C1, @C1CatFace, @C1BrMaybelline, 'Fit Me Matte Foundation 220', 280.00, 499.00, '2027-07-31', 80, 15, 'active', NULL),
(@C1, @C1CatFace, @C1BrLoreal, 'L''Oréal Infallible 24H Fresh', 380.00, 749.00, '2027-10-31', 50, 10, 'active', NULL),
(@C1, @C1CatFace, @C1BrFenty, 'Fenty Eaze Drop Skin Tint', 650.00, 1950.00, '2027-12-31', 20, 5, 'active', NULL),
(@C1, @C1CatFace, @C1BrMaybelline, 'Fit Me Loose Setting Powder', 200.00, 399.00, '2028-01-31', 65, 12, 'active', NULL),
(@C1, @C1CatFace, @C1BrRevlon, 'Revlon ColorStay Foundation', 320.00, 599.00, '2027-09-30', 45, 10, 'active', NULL),

-- Eye Cosmetics (4 products)
(@C1, @C1CatEye, @C1BrMaybelline, 'Hyper Sharp Liner Black', 180.00, 349.00, '2027-06-30', 95, 20, 'active', NULL),
(@C1, @C1CatEye, @C1BrMaybelline, 'Sky High Waterproof Mascara', 240.00, 449.00, '2027-08-31', 70, 15, 'active', NULL),
(@C1, @C1CatEye, @C1BrBenefit, 'Benefit Goof Proof Brow Pencil', 380.00, 1050.00, '2027-10-31', 30, 8, 'active', NULL),
(@C1, @C1CatEye, @C1BrNYX, 'NYX Ultimate Shadow Palette', 450.00, 850.00, '2028-03-31', 25, 5, 'active', NULL),

-- Skincare Essentials (5 products)
(@C1, @C1CatSkin, @C1BrOrdinary, 'Niacinamide 10% + Zinc 1%', 170.00, 370.00, '2027-08-31', 110, 20, 'active', NULL),
(@C1, @C1CatSkin, @C1BrCetaphil, 'Cetaphil Daily Facial Cleanser', 260.00, 499.00, '2028-01-31', 85, 15, 'active', NULL),
(@C1, @C1CatSkin, @C1BrNeutrogena, 'Hydro Boost Gel Cream', 320.00, 699.00, '2027-12-31', 60, 12, 'active', NULL),
(@C1, @C1CatSkin, @C1BrOlay, 'Olay Total Effects 7-in-1', 380.00, 899.00, '2027-11-30', 40, 8, 'active', NULL),
(@C1, @C1CatSkin, @C1BrOrdinary, 'AHA 30% + BHA 2% Peeling', 220.00, 450.00, '2027-09-30', 55, 10, 'active', NULL),

-- Cheek Products (3 products)
(@C1, @C1CatCheek, @C1BrColourette, 'Colourette Colourtint Cheek', 130.00, 249.00, '2027-10-31', 80, 15, 'active', NULL),
(@C1, @C1CatCheek, @C1BrBenefit, 'Benefit GALifornia Blush', 480.00, 1550.00, '2028-01-31', 18, 5, 'active', NULL),
(@C1, @C1CatCheek, @C1BrFenty, 'Fenty Sun Stalk''r Bronzer', 520.00, 1350.00, '2027-12-31', 15, 5, 'active', NULL),

-- Hair & Scalp Care (3 products)
(@C1, @C1CatHair, @C1BrPantene, 'Pantene Miracles Shampoo 300ml', 200.00, 389.00, '2028-06-30', 70, 15, 'active', NULL),
(@C1, @C1CatHair, @C1BrDove, 'Dove Intensive Repair Shampoo', 170.00, 329.00, '2028-05-31', 65, 15, 'active', NULL),
(@C1, @C1CatHair, @C1BrLoreal, 'L''Oréal Elseve Total Repair 5', 250.00, 499.00, '2028-03-31', 40, 10, 'active', NULL),

-- Nail Polish & Care (2 products)
(@C1, @C1CatNail, @C1BrOPI, 'OPI Nail Lacquer Pink Flamenco', 260.00, 599.00, '2028-12-31', 50, 10, 'active', NULL),
(@C1, @C1CatNail, @C1BrRevlon, 'Revlon ColorStay Gel Envy', 140.00, 279.00, '2028-06-30', 60, 12, 'active', NULL),

-- Perfume & Body Mist (2 products)
(@C1, @C1CatPerf, @C1BrBBW, 'A Thousand Wishes Fine Mist', 350.00, 799.00, '2028-06-30', 40, 8, 'active', NULL),
(@C1, @C1CatPerf, @C1BrBBW, 'Champagne Toast Body Mist', 350.00, 799.00, '2028-12-31', 45, 10, 'active', NULL),

-- Bath & Body (3 products)
(@C1, @C1CatBody, @C1BrNivea, 'Nivea Body Lotion UV Extra White', 190.00, 369.00, '2028-03-31', 90, 20, 'active', NULL),
(@C1, @C1CatBody, @C1BrDove, 'Dove Beauty Bar Soap 6-pack', 180.00, 349.00, '2028-04-30', 80, 15, 'active', NULL),
(@C1, @C1CatBody, @C1BrNivea, 'Nivea Men Cool Kick Deo Spray', 130.00, 249.00, '2028-02-28', 55, 10, 'active', NULL),

-- Beauty Accessories (2 products)
(@C1, @C1CatAcc, @C1BrNYX, 'NYX Matte Finish Setting Spray', 250.00, 499.00, '2027-10-31', 45, 10, 'active', NULL),
(@C1, @C1CatAcc, @C1BrBenefit, 'Benefit Brow Setter Clear Gel', 350.00, 950.00, '2028-02-28', 20, 5, 'active', NULL);

-- Grab C1 product IDs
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
-- C1 PURCHASE ORDERS (8 orders)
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
-- C1 PURCHASE ORDER ITEMS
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
-- C1 SUPPLIER PAYMENTS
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
-- C1 CASH SESSIONS
-- ============================================================================
INSERT INTO Cash_Sessions (user_id, opening_cash, closing_cash, expected_closing, variance, opened_at, closed_at, status, verified_status, verified_by_name, verified_at) VALUES
(@C1Cashier1, 5000.00, 16890.00, 16890.00, 0.00, '2026-01-15 08:00:00', '2026-01-15 17:00:00', 'closed', 'verified', 'Katrina Joy Navarro', '2026-01-15 17:15:00'),
(@C1Cashier2, 5000.00, 13450.00, 13450.00, 0.00, '2026-01-15 08:00:00', '2026-01-15 17:00:00', 'closed', 'verified', 'Katrina Joy Navarro', '2026-01-15 17:20:00'),
(@C1Cashier1, 5000.00, 21200.00, 21280.00, -80.00, '2026-01-20 08:00:00', '2026-01-20 17:00:00', 'closed', 'verified', 'Katrina Joy Navarro', '2026-01-20 17:10:00'),
(@C1Cashier2, 5000.00, 14670.00, 14670.00, 0.00, '2026-01-20 08:00:00', '2026-01-20 17:00:00', 'closed', NULL, NULL, NULL),
(@C1Cashier1, 5000.00, 25400.00, 25400.00, 0.00, '2026-02-14 08:00:00', '2026-02-14 17:00:00', 'closed', 'verified', 'Katrina Joy Navarro', '2026-02-14 17:10:00'),
(@C1Cashier1, 5000.00, NULL, NULL, NULL, '2026-03-10 08:00:00', NULL, 'open', NULL, NULL, NULL);

-- ============================================================================
-- C1 SALES (32 transactions)
-- ============================================================================
-- Week 1: Jan 15-17
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@C1, @C1Cashier1, 1747.00, 'CASH', '2026-01-15 09:15:00', 'completed'),
(@C1, @C1Cashier2, 2698.00, 'GCASH', '2026-01-15 10:00:00', 'completed'),
(@C1, @C1Cashier1, 3849.00, 'CARD', '2026-01-15 11:30:00', 'completed'),
(@C1, @C1Cashier2, 997.00, 'CASH', '2026-01-15 13:00:00', 'completed'),
(@C1, @C1Cashier1, 1598.00, 'GCASH', '2026-01-15 14:30:00', 'completed'),
(@C1, @C1Cashier1, 2348.00, 'CASH', '2026-01-16 09:00:00', 'completed'),
(@C1, @C1Cashier2, 4649.00, 'CARD', '2026-01-16 10:30:00', 'completed'),
(@C1, @C1Cashier1, 748.00, 'CASH', '2026-01-17 09:15:00', 'completed');

-- Week 2: Jan 20-22
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@C1, @C1Cashier1, 3299.00, 'CARD', '2026-01-20 09:00:00', 'completed'),
(@C1, @C1Cashier2, 1498.00, 'CASH', '2026-01-20 10:15:00', 'completed'),
(@C1, @C1Cashier1, 5248.00, 'GCASH', '2026-01-20 11:30:00', 'completed'),
(@C1, @C1Cashier2, 1797.00, 'CASH', '2026-01-20 13:00:00', 'completed'),
(@C1, @C1Cashier1, 899.00, 'PAYMAYA', '2026-01-20 14:30:00', 'completed'),
(@C1, @C1Cashier1, 2447.00, 'CASH', '2026-01-22 09:00:00', 'completed'),
(@C1, @C1Cashier2, 3198.00, 'CARD', '2026-01-22 11:00:00', 'completed');

-- Feb (Valentine's period)
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@C1, @C1Cashier1, 1847.00, 'CASH', '2026-02-01 09:00:00', 'completed'),
(@C1, @C1Cashier2, 2598.00, 'GCASH', '2026-02-01 10:30:00', 'completed'),
(@C1, @C1Cashier1, 4549.00, 'CARD', '2026-02-03 09:15:00', 'completed'),
(@C1, @C1Cashier2, 1398.00, 'CASH', '2026-02-05 10:00:00', 'completed'),
(@C1, @C1Cashier1, 6750.00, 'CARD', '2026-02-10 10:00:00', 'completed'),
(@C1, @C1Cashier2, 8200.00, 'GCASH', '2026-02-10 13:00:00', 'completed'),
(@C1, @C1Cashier1, 11500.00, 'CARD', '2026-02-14 10:00:00', 'completed'),
(@C1, @C1Cashier2, 9350.00, 'GCASH', '2026-02-14 13:30:00', 'completed'),
(@C1, @C1Cashier1, 5899.00, 'CARD', '2026-02-14 15:00:00', 'completed');

-- March
INSERT INTO Sales (company_id, cashier_id, total_amount, payment_method, sale_date, status) VALUES
(@C1, @C1Cashier1, 2797.00, 'CASH', '2026-03-01 09:00:00', 'completed'),
(@C1, @C1Cashier2, 1648.00, 'GCASH', '2026-03-02 10:00:00', 'completed'),
(@C1, @C1Cashier1, 3999.00, 'CARD', '2026-03-03 11:15:00', 'completed'),
(@C1, @C1Cashier2, 2098.00, 'CASH', '2026-03-05 09:30:00', 'completed'),
(@C1, @C1Cashier1, 4450.00, 'GCASH', '2026-03-06 10:00:00', 'completed'),
(@C1, @C1Cashier2, 1299.00, 'CASH', '2026-03-07 14:00:00', 'completed'),
(@C1, @C1Cashier1, 5680.00, 'CARD', '2026-03-08 10:30:00', 'completed'),
(@C1, @C1Cashier2, 3150.00, 'GCASH', '2026-03-09 11:00:00', 'completed'),
(@C1, @C1Cashier1, 2499.00, 'CASH', '2026-03-10 09:30:00', 'completed');

DECLARE @C1SaleFirst INT = (SELECT MIN(sale_id) FROM Sales WHERE company_id = @C1);

-- ============================================================================
-- C1 SALE ITEMS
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

-- Sale 9: Eye cosmetics combo (card)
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

-- March sales items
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

INSERT INTO Sale_Items (sale_id, product_id, quantity, price) VALUES
(@C1SaleFirst+32, @C1P15, 2, 370.00),
(@C1SaleFirst+32, @C1P16, 1, 499.00),
(@C1SaleFirst+32, @C1P1, 1, 499.00),
(@C1SaleFirst+32, @C1P5, 1, 399.00);

-- ============================================================================
-- C1 REFUNDS
-- ============================================================================
INSERT INTO Refunds (sale_id, amount, reason, status, approved_by, created_at) VALUES
(@C1SaleFirst+3, 499.00, 'Customer purchased wrong shade of lip product', 'approved', @C1Manager, '2026-01-16 09:00:00'),
(@C1SaleFirst+7, 249.00, 'Colourette tint already expired upon inspection', 'approved', @C1Manager, '2026-01-18 10:30:00'),
(@C1SaleFirst+12, 799.00, 'A Thousand Wishes – allergic reaction to fragrance', 'approved', @C1Owner, '2026-01-21 14:00:00'),
(@C1SaleFirst+18, 249.00, 'Nivea deo spray can dented during packaging', 'pending', NULL, '2026-02-06 11:00:00'),
(@C1SaleFirst+24, 499.00, 'Cetaphil cleanser size different from expected', 'rejected', @C1Manager, '2026-03-02 15:00:00');

-- ============================================================================
-- C1 INVENTORY MOVEMENTS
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
-- C1 EXPENSES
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
-- C1 PETTY CASH FUND
-- ============================================================================
IF NOT EXISTS (SELECT 1 FROM Petty_Cash_Fund WHERE company_id = @C1)
INSERT INTO Petty_Cash_Fund (company_id, current_balance, fund_ceiling, updated_at)
VALUES (@C1, 7200.00, 20000.00, GETDATE());

-- ============================================================================
-- C1 PETTY CASH TRANSACTIONS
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
-- C1 ACCOUNTING TRANSACTIONS
-- ============================================================================
INSERT INTO Accounting_Transactions (company_id, reference_type, reference_id, amount, transaction_type, status, created_at, description, justification, authorized_by) VALUES
(@C1, 'cash_flow', 1, 40000.00, 'Cash In', 'approved', '2026-01-01 08:00:00', 'Initial capital for store launch', 'Owner startup capital injection', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 2, 65000.00, 'Cash Out', 'approved', '2026-01-05 09:00:00', 'January store rental payment', 'Monthly lease obligation', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 3, 26100.00, 'Cash Out', 'approved', '2026-01-07 10:00:00', 'Payment to BeautyBox Distribution – PO#1', 'Lip + foundation restock', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 4, 31900.00, 'Cash Out', 'approved', '2026-01-10 11:00:00', 'Payment to Cosmetics Hub Manila – PO#2', 'Premium beauty product restock', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 5, 20000.00, 'Cash In', 'approved', '2026-02-01 08:00:00', 'February working capital allocation', 'Monthly capital replenishment', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 6, 65000.00, 'Cash Out', 'approved', '2026-02-05 09:00:00', 'February store rental payment', 'Monthly lease obligation', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 7, 12000.00, 'Cash Out', 'approved', '2026-02-01 10:00:00', 'Valentine''s marketing budget – social media', 'Approved ad spend for V-Day promos', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 8, 9500.00, 'Cash Out', 'approved', '2026-02-20 10:00:00', 'Business insurance premium – February', 'Monthly insurance obligation', 'Christine Rose Santos'),
(@C1, 'cash_flow', 9, 25000.00, 'Cash In', 'approved', '2026-03-01 08:00:00', 'March operating capital allocation', 'Monthly capital replenishment', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 10, 65000.00, 'Cash Out', 'approved', '2026-03-05 09:00:00', 'March store rental payment', 'Monthly lease obligation', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 11, 12400.00, 'Cash Out', 'approved', '2026-02-24 09:00:00', 'Payment to Hair Essentials PH – PO#6', 'Hair care products supplier payment', 'Christine Rose Santos'),
(@C1, 'cash_flow', 12, 5000.00, 'Cash In', 'approved', '2026-03-07 08:00:00', 'Owner emergency fund top-up', 'For pending supplier payments', 'Sophia Anne Rivera'),
(@C1, 'cash_flow', 13, 3200.00, 'Cash Out', 'pending', '2026-03-08 14:00:00', 'LED signage repair – awaiting approval', 'Storefront maintenance quote', NULL);

-- ============================================================================
-- C1 PERMISSION REQUESTS
-- ============================================================================
INSERT INTO Permission_Requests (company_id, requested_by, request_type, status, notes, created_at) VALUES
(@C1, @C1Cashier1, 'profile_update', 'approved', 'Update contact number – new number', '2026-01-10 09:00:00'),
(@C1, @C1Cashier2, 'discount_request', 'approved', '10% PWD discount for walk-in customer', '2026-01-15 13:00:00'),
(@C1, @C1Manager, 'price_change', 'approved', 'Adjust Colourette Colourtint from P249 to P199 for Jan sale', '2026-01-12 10:00:00'),
(@C1, @C1Cashier1, 'refund', 'approved', 'Customer returned lip product – wrong shade', '2026-01-16 09:00:00'),
(@C1, @C1Cashier2, 'discount_request', 'rejected', 'Requested 25% bulk discount – exceeds limit', '2026-01-20 14:00:00'),
(@C1, @C1Manager, 'store_update', 'approved', 'Update store operating hours – extended V-Day hours', '2026-02-10 11:00:00'),
(@C1, @C1Cashier1, 'void', 'pending', 'Wrong barcode scanned – need to void transaction', '2026-02-06 10:00:00'),
(@C1, @C1Acct, 'profile_update', 'approved', 'Update email – company domain migration', '2026-02-15 09:30:00'),
(@C1, @C1Manager, 'price_change', 'pending', 'Review Fenty Icon pricing – competitor dropped price', '2026-03-05 10:00:00'),
(@C1, @C1Cashier2, 'refund', 'pending', 'Customer returning body mist – doesn''t like scent', '2026-03-08 14:00:00');

-- ============================================================================
-- C1 SUPPLIER REQUESTS
-- ============================================================================
INSERT INTO Supplier_Requests (company_id, requested_by, supplier_name, contact_info, address, reason, status, reviewed_by, reviewed_at, notes, created_at) VALUES
(@C1, @C1Manager, 'Sunnies Face Direct', 'wholesale@sunniesface.ph', 'BGC Corporate Center, Taguig', 'High customer demand for Sunnies Face lip products', 'approved', @C1Owner, '2026-01-20 10:00:00', 'Approved – great local PH brand', '2026-01-18 09:00:00'),
(@C1, @C1Manager, 'Glow Recipe PH Dist.', 'supply@glowrecipeph.com', '5F Shangri-La Plaza, Mandaluyong', 'Want to add K-beauty watermelon skincare line', 'approved', @C1Owner, '2026-02-05 11:00:00', 'Good for skincare section expansion', '2026-02-03 14:00:00'),
(@C1, @C1Cashier1, 'BYS Cosmetics PH', 'partner@byscosmeticsph.com', '12 Sen. Gil Puyat Ave., Makati', 'Affordable brand customers keep asking about', 'pending', NULL, NULL, NULL, '2026-02-20 09:00:00'),
(@C1, @C1Manager, 'Issy & Co.', 'wholesale@issyandco.ph', 'Unit 8, The Podium, Ortigas', 'Popular local clean beauty brand – high demand', 'approved', @C1Owner, '2026-03-02 09:00:00', 'Perfect fit for our clean beauty lineup', '2026-02-28 15:00:00'),
(@C1, @C1Manager, 'No Name Trading', 'fake@email.com', 'Unknown location', 'Testing supplier request process', 'rejected', @C1Owner, '2026-03-01 10:00:00', 'Rejected – unverified supplier', '2026-02-27 16:00:00');

-- ============================================================================
-- C1 AUDIT LOGS
-- ============================================================================
INSERT INTO Audit_Logs (user_id, company_id, module_name, submodule_name, action_type, reference_id, details, created_at) VALUES
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Manager, 'Created manager account for Katrina Joy Navarro', '2026-01-02 08:00:00'),
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Cashier1, 'Created cashier account for Mariel Faith Gonzales', '2026-01-02 08:05:00'),
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Cashier2, 'Created cashier account for Angela Mae Bautista', '2026-01-03 08:00:00'),
(@C1Owner, @C1, 'User Management', 'Users', 'create', @C1Acct, 'Created accounting account for Christine Rose Santos', '2026-01-03 08:05:00'),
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
(@C1Manager, @C1, 'Permissions', 'Requests', 'update', NULL, 'Approved PWD discount request from Angela', '2026-01-15 13:15:00'),
(@C1Owner, @C1, 'Permissions', 'Requests', 'update', NULL, 'Approved price change: Colourette Jan sale price', '2026-01-12 10:30:00'),
(@C1Owner, @C1, 'Settings', 'Company', 'update', NULL, 'Updated receipt footer message', '2026-01-01 10:00:00'),
(@C1Owner, @C1, 'Settings', 'Company', 'update', NULL, 'Configured tax rate to 12%', '2026-01-01 10:05:00');

-- ============================================================================
-- END COMPANY 1 DATA
-- ============================================================================

COMMIT TRANSACTION;
PRINT '=========================================================';
PRINT 'Company 1 Seeder completed successfully!';
PRINT '=========================================================';
PRINT '';
PRINT 'Company ID 1 — Seeded Data:';
PRINT '  - 5 Users (owner, manager, 2 cashiers, accounting)';
PRINT '  - 10 Categories, 18 Brands, 8 Suppliers';
PRINT '  - 35 Products (beauty & cosmetics)';
PRINT '  - 8 Purchase Orders, 18 PO Items, 7 Supplier Payments';
PRINT '  - 6 Cash Sessions, 32 Sales, 90+ Sale Items';
PRINT '  - 5 Refunds, 21 Inventory Movements';
PRINT '  - 15 Expenses, 1 Petty Cash Fund, 12 Petty Cash Txns';
PRINT '  - 13 Accounting Txns, 10 Permission Requests';
PRINT '  - 5 Supplier Requests, 26 Audit Logs';
PRINT '';
PRINT 'NOTE: All demo user passwords are "Demo@123456"';
PRINT 'The BCrypt hash is a placeholder. Update via the backend API or';
PRINT 'generate a real hash with: BCrypt.Net.BCrypt.HashPassword("Demo@123456")';
PRINT '=========================================================';

END TRY
BEGIN CATCH
    ROLLBACK TRANSACTION;
    PRINT 'ERROR: Company 1 Seeder failed!';
    PRINT 'Error Number: ' + CAST(ERROR_NUMBER() AS NVARCHAR(10));
    PRINT 'Error Message: ' + ERROR_MESSAGE();
    PRINT 'Error Line: ' + CAST(ERROR_LINE() AS NVARCHAR(10));
END CATCH;
