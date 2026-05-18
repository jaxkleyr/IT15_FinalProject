-- ============================================
-- CLEAR RATE LIMIT DATA FROM ONLINE DATABASE
-- ============================================
-- Run this script in your Azure SQL Database or online database
-- to immediately remove all rate limit lockouts

-- Step 1: Clear all rate limit records
DELETE FROM dbo.Login_Attempt_States;

-- Step 2: Verify the data is cleared
SELECT COUNT(*) AS RemainingRecords FROM dbo.Login_Attempt_States;

-- Step 3 (Optional): If you want to completely remove the table
-- Uncomment the line below to drop the table permanently
-- DROP TABLE IF EXISTS dbo.Login_Attempt_States;

-- ============================================
-- RESULT: All login lockouts are now cleared
-- You can now login immediately without waiting
-- ============================================
