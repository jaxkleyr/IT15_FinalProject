-- Migrate Suppliers table from single contact_info column to three separate columns.
-- Run this once on your database.

-- Step 1: Add separate contact columns if they don't exist
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Suppliers') AND name = 'contact_person')
BEGIN
    ALTER TABLE dbo.Suppliers ADD contact_person NVARCHAR(100) NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Suppliers') AND name = 'email')
BEGIN
    ALTER TABLE dbo.Suppliers ADD email NVARCHAR(100) NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Suppliers') AND name = 'contact_number')
BEGIN
    ALTER TABLE dbo.Suppliers ADD contact_number NVARCHAR(30) NULL;
END
GO

-- Step 2: Migrate data from contact_info (format: "contactPerson||email||phone") into separate columns
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Suppliers') AND name = 'contact_info')
BEGIN
    UPDATE dbo.Suppliers
    SET
        contact_person = NULLIF(LTRIM(RTRIM(
            CASE
                WHEN CHARINDEX('||', contact_info) > 0
                    THEN LEFT(contact_info, CHARINDEX('||', contact_info) - 1)
                ELSE contact_info
            END
        )), ''),
        email = NULLIF(LTRIM(RTRIM(
            CASE
                WHEN CHARINDEX('||', contact_info) > 0 AND CHARINDEX('||', contact_info, CHARINDEX('||', contact_info) + 2) > 0
                    THEN SUBSTRING(contact_info,
                                   CHARINDEX('||', contact_info) + 2,
                                   CHARINDEX('||', contact_info, CHARINDEX('||', contact_info) + 2) - CHARINDEX('||', contact_info) - 2)
                WHEN CHARINDEX('||', contact_info) > 0
                    THEN SUBSTRING(contact_info, CHARINDEX('||', contact_info) + 2, LEN(contact_info))
                ELSE NULL
            END
        )), ''),
        contact_number = NULLIF(LTRIM(RTRIM(
            CASE
                WHEN CHARINDEX('||', contact_info, CHARINDEX('||', contact_info) + 2) > 0
                    THEN SUBSTRING(contact_info,
                                   CHARINDEX('||', contact_info, CHARINDEX('||', contact_info) + 2) + 2,
                                   LEN(contact_info))
                ELSE NULL
            END
        )), '')
    WHERE contact_info IS NOT NULL;
END
GO

-- Step 3 (optional, run after verifying data): drop the old contact_info column
-- ALTER TABLE dbo.Suppliers DROP CONSTRAINT IF EXISTS ... -- drop any check constraints first if needed
-- ALTER TABLE dbo.Suppliers DROP COLUMN contact_info;
-- GO
