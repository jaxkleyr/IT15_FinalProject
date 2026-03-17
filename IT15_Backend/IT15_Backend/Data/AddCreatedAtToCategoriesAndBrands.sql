-- Add created_at column to Categories and Brands for date-created display.
-- Run this once on your database. After running:
-- 1. Remove [NotMapped] from CreatedAt in Models/Category.cs and Models/Brand.cs
-- 2. In Data/AppDbContext.cs, add back for both Brand and Category:
--    entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getdate())").HasColumnName("created_at");

IF NOT EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.Categories') AND name = 'created_at'
)
BEGIN
    ALTER TABLE dbo.Categories ADD created_at DATETIME2 NULL;
    UPDATE dbo.Categories SET created_at = GETUTCDATE() WHERE created_at IS NULL;
    ALTER TABLE dbo.Categories ADD CONSTRAINT DF_Categories_created_at DEFAULT (GETUTCDATE()) FOR created_at;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.Brands') AND name = 'created_at'
)
BEGIN
    ALTER TABLE dbo.Brands ADD created_at DATETIME2 NULL;
    UPDATE dbo.Brands SET created_at = GETUTCDATE() WHERE created_at IS NULL;
    ALTER TABLE dbo.Brands ADD CONSTRAINT DF_Brands_created_at DEFAULT (GETUTCDATE()) FOR created_at;
END
GO
