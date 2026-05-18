-- Ensure Google login columns exist in Users table
-- Run this script on your database if Google login is failing

-- Add GoogleSubject column if it doesn't exist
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

-- Add GoogleEmail column if it doesn't exist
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

-- Add GoogleLinkedAt column if it doesn't exist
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

-- Create unique index on GoogleSubject if it doesn't exist
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Users_GoogleSubject' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
    CREATE UNIQUE INDEX UX_Users_GoogleSubject ON dbo.Users(GoogleSubject) WHERE GoogleSubject IS NOT NULL;
    PRINT 'Unique index UX_Users_GoogleSubject created';
END
ELSE
BEGIN
    PRINT 'Unique index UX_Users_GoogleSubject already exists';
END
GO

PRINT 'Google login columns setup complete';
GO
