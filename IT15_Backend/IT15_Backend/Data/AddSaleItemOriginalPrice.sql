-- Add original_price to Sale_Items for POS discount/price-change display.
-- Run once against your database (e.g. SQL Server).
IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'dbo.Sale_Items') AND name = 'original_price'
)
BEGIN
  ALTER TABLE dbo.Sale_Items
  ADD original_price DECIMAL(10, 2) NULL;
END
GO
