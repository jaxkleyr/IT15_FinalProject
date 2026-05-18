-- ============================================
-- RUN THIS ON YOUR DATABASE TO FIX GOOGLE LOGIN
-- ============================================

-- This script adds the required columns for Google login
-- Run this on your LOCAL database if testing locally
-- Run this on your PRODUCTION database if testing on runasp.net

USE [your_database_name];  -- Change this to your actual database name
GO

-- Add GoogleSubject column if it doesn't exist
IF COL_LENGTH('dbo.Users', 'GoogleSubject') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD GoogleSubject NVARCHAR(128) NULL;
    PRINT '✓ GoogleSubject column added';
END
ELSE
BEGIN
    PRINT '✓ GoogleSubject column already exists';
END
GO

-- Add GoogleEmail column if it doesn't exist
IF COL_LENGTH('dbo.Users', 'GoogleEmail') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD GoogleEmail NVARCHAR(120) NULL;
    PRINT '✓ GoogleEmail column added';
END
ELSE
BEGIN
    PRINT '✓ GoogleEmail column already exists';
END
GO

-- Add GoogleLinkedAt column if it doesn't exist
IF COL_LENGTH('dbo.Users', 'GoogleLinkedAt') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD GoogleLinkedAt DATETIME2 NULL;
    PRINT '✓ GoogleLinkedAt column added';
END
ELSE
BEGIN
    PRINT '✓ GoogleLinkedAt column already exists';
END
GO

-- Create unique index on GoogleSubject if it doesn't exist
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Users_GoogleSubject' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
    CREATE UNIQUE INDEX UX_Users_GoogleSubject ON dbo.Users(GoogleSubject) WHERE GoogleSubject IS NOT NULL;
    PRINT '✓ Unique index UX_Users_GoogleSubject created';
END
ELSE
BEGIN
    PRINT '✓ Unique index UX_Users_GoogleSubject already exists';
END
GO

-- Verify the columns exist
SELECT 
    COLUMN_NAME,
    DATA_TYPE,
    CHARACTER_MAXIMUM_LENGTH,
    IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Users'
AND COLUMN_NAME IN ('GoogleSubject', 'GoogleEmail', 'GoogleLinkedAt')
ORDER BY COLUMN_NAME;
GO

PRINT '';
PRINT '============================================';
PRINT 'Google login columns setup complete!';
PRINT '============================================';
PRINT '';
PRINT 'Next steps:';
PRINT '1. Restart your backend application';
PRINT '2. Try Google login again';
PRINT '3. Should work now!';
GO
