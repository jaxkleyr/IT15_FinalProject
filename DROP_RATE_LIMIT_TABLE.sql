-- ============================================
-- DROP RATE LIMITING TABLE FROM PRODUCTION DATABASE
-- ============================================
-- Run this on your ONLINE/PRODUCTION database
-- NOT on your local development database
-- ============================================

-- Check if table exists first
IF OBJECT_ID('dbo.Login_Attempt_States', 'U') IS NOT NULL
BEGIN
    PRINT 'Table Login_Attempt_States exists. Dropping...'
    DROP TABLE dbo.Login_Attempt_States;
    PRINT 'Table Login_Attempt_States dropped successfully.'
END
ELSE
BEGIN
    PRINT 'Table Login_Attempt_States does not exist. Nothing to drop.'
END

-- Verify table is gone
IF OBJECT_ID('dbo.Login_Attempt_States', 'U') IS NULL
BEGIN
    PRINT '✅ SUCCESS: Table Login_Attempt_States has been removed.'
END
ELSE
BEGIN
    PRINT '❌ ERROR: Table Login_Attempt_States still exists!'
END

-- ============================================
-- ALTERNATIVE: Just clear the data (keep table structure)
-- ============================================
-- Uncomment the lines below if you want to keep the table but clear data:

-- DELETE FROM dbo.Login_Attempt_States;
-- PRINT 'All data cleared from Login_Attempt_States table.'

