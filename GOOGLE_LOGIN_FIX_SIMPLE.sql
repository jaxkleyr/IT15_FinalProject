-- ============================================
-- GOOGLE LOGIN FIX - Run this in Azure Data Studio
-- ============================================

-- Add GoogleSubject column
IF COL_LENGTH('dbo.Users', 'GoogleSubject') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD GoogleSubject NVARCHAR(128) NULL;
    PRINT 'GoogleSubject column added';
END
ELSE
BEGIN
    PRINT 'GoogleSubject column already exists';
END
GO

-- Add GoogleEmail column
IF COL_LENGTH('dbo.Users', 'GoogleEmail') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD GoogleEmail NVARCHAR(120) NULL;
    PRINT 'GoogleEmail column added';
END
ELSE
BEGIN
    PRINT 'GoogleEmail column already exists';
END
GO

-- Add GoogleLinkedAt column
IF COL_LENGTH('dbo.Users', 'GoogleLinkedAt') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD GoogleLinkedAt DATETIME2 NULL;
    PRINT 'GoogleLinkedAt column added';
END
ELSE
BEGIN
    PRINT 'GoogleLinkedAt column already exists';
END
GO

-- Create unique index
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Users_GoogleSubject' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
    CREATE UNIQUE INDEX UX_Users_GoogleSubject ON dbo.Users(GoogleSubject) WHERE GoogleSubject IS NOT NULL;
    PRINT 'Unique index created';
END
ELSE
BEGIN
    PRINT 'Unique index already exists';
END
GO

-- Verify columns were added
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

PRINT 'Google login columns setup complete!';
GO
