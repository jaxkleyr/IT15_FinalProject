-- Clear all rate limit data from the database
-- Run this script to remove all login attempt tracking data

-- Option 1: Delete all records (keeps the table structure)
DELETE FROM dbo.Login_Attempt_States;

-- Option 2: Drop the entire table (if you want to remove it completely)
-- DROP TABLE IF EXISTS dbo.Login_Attempt_States;

-- Verify the data is cleared
SELECT COUNT(*) AS RemainingRecords FROM dbo.Login_Attempt_States;
