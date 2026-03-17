-- Add created_at column to Suppliers for date-created display.
-- Run this once on your database. After running, the column will appear in the View Supplier modal.

IF NOT EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.Suppliers') AND name = 'created_at'
)
BEGIN
    ALTER TABLE dbo.Suppliers ADD created_at DATETIME2 NULL;
    UPDATE dbo.Suppliers SET created_at = GETUTCDATE() WHERE created_at IS NULL;
    ALTER TABLE dbo.Suppliers ADD CONSTRAINT DF_Suppliers_created_at DEFAULT (GETUTCDATE()) FOR created_at;
END
GO
