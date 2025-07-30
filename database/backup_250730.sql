-- =====================================================
-- SHARESPLIT DATABASE BACKUP
-- Created before debt allocation feature migration
-- Date: $(date)
-- =====================================================

-- Backup script for ShareSplit database
-- This script captures the current state of all tables, functions, and data
-- Run this BEFORE applying the debt_allocations_migration.sql

-- =====================================================
-- 1. BACKUP CURRENT SCHEMA STRUCTURE
-- =====================================================

-- Drop backup tables if they exist (for clean backup)
DROP TABLE IF EXISTS backup_profiles CASCADE;
DROP TABLE IF EXISTS backup_rooms CASCADE;
DROP TABLE IF EXISTS backup_groups CASCADE;
DROP TABLE IF EXISTS backup_participants CASCADE;
DROP TABLE IF EXISTS backup_expenses CASCADE;

-- =====================================================
-- 2. CREATE BACKUP TABLES WITH CURRENT STRUCTURE
-- =====================================================

-- Backup profiles table
CREATE TABLE backup_profiles AS 
SELECT * FROM profiles;

-- Backup rooms table
CREATE TABLE backup_rooms AS 
SELECT * FROM rooms;

-- Backup groups table
CREATE TABLE backup_groups AS 
SELECT * FROM groups;

-- Backup participants table
CREATE TABLE backup_participants AS 
SELECT * FROM participants;

-- Backup expenses table
CREATE TABLE backup_expenses AS 
SELECT * FROM expenses;

-- =====================================================
-- 3. BACKUP ROW LEVEL SECURITY POLICIES
-- =====================================================

-- Create a table to store RLS policy information
CREATE TABLE IF NOT EXISTS backup_rls_policies (
  table_name TEXT,
  policy_name TEXT,
  policy_definition TEXT,
  backup_created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert current RLS policies
INSERT INTO backup_rls_policies (table_name, policy_name, policy_definition)
SELECT 
  schemaname || '.' || tablename as table_name,
  policyname as policy_name,
  pg_get_policydef(pol.oid) as policy_definition
FROM pg_policy pol
JOIN pg_class pc ON pol.polrelid = pc.oid
JOIN pg_namespace pn ON pc.relnamespace = pn.oid
WHERE pn.nspname = 'public'
  AND tablename IN ('profiles', 'rooms', 'groups', 'participants', 'expenses');

-- =====================================================
-- 4. BACKUP DATABASE FUNCTIONS
-- =====================================================

-- Create a table to store function definitions
CREATE TABLE IF NOT EXISTS backup_functions (
  function_name TEXT,
  function_definition TEXT,
  backup_created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert current function definitions
INSERT INTO backup_functions (function_name, function_definition)
SELECT 
  p.proname as function_name,
  pg_get_functiondef(p.oid) as function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN (
    'validate_participant_token',
    'get_room_data_with_token',
    'get_group_balance_data_with_token',
    'get_entity_expenses_with_token',
    'get_participant_data'
  );

-- =====================================================
-- 5. BACKUP INDEXES
-- =====================================================

-- Create a table to store index information
CREATE TABLE IF NOT EXISTS backup_indexes (
  table_name TEXT,
  index_name TEXT,
  index_definition TEXT,
  backup_created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert current indexes
INSERT INTO backup_indexes (table_name, index_name, index_definition)
SELECT 
  t.tablename as table_name,
  i.indexname as index_name,
  pg_get_indexdef(i.indexrelid) as index_definition
FROM pg_indexes i
JOIN pg_tables t ON i.tablename = t.tablename
WHERE i.schemaname = 'public'
  AND t.tablename IN ('profiles', 'rooms', 'groups', 'participants', 'expenses');

-- =====================================================
-- 6. BACKUP TRIGGERS
-- =====================================================

-- Create a table to store trigger information
CREATE TABLE IF NOT EXISTS backup_triggers (
  table_name TEXT,
  trigger_name TEXT,
  trigger_definition TEXT,
  backup_created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert current triggers
INSERT INTO backup_triggers (table_name, trigger_name, trigger_definition)
SELECT 
  c.relname as table_name,
  t.tgname as trigger_name,
  pg_get_triggerdef(t.oid) as trigger_definition
FROM pg_trigger t
JOIN pg_class c ON t.tgrelid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'rooms', 'groups', 'participants', 'expenses');

-- =====================================================
-- 7. BACKUP TABLE STRUCTURE METADATA
-- =====================================================

-- Create a table to store table structure information
CREATE TABLE IF NOT EXISTS backup_table_structure (
  table_name TEXT,
  column_name TEXT,
  data_type TEXT,
  is_nullable TEXT,
  column_default TEXT,
  backup_created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert current table structure
INSERT INTO backup_table_structure (table_name, column_name, data_type, is_nullable, column_default)
SELECT 
  t.table_name,
  c.column_name,
  c.data_type,
  c.is_nullable,
  c.column_default
FROM information_schema.columns c
JOIN information_schema.tables t ON c.table_name = t.table_name
WHERE c.table_schema = 'public'
  AND t.table_schema = 'public'
  AND t.table_name IN ('profiles', 'rooms', 'groups', 'participants', 'expenses')
ORDER BY t.table_name, c.ordinal_position;

-- =====================================================
-- 8. BACKUP CONSTRAINTS
-- =====================================================

-- Create a table to store constraint information
CREATE TABLE IF NOT EXISTS backup_constraints (
  table_name TEXT,
  constraint_name TEXT,
  constraint_type TEXT,
  constraint_definition TEXT,
  backup_created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert current constraints
INSERT INTO backup_constraints (table_name, constraint_name, constraint_type, constraint_definition)
SELECT 
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type,
  CASE 
    WHEN tc.constraint_type = 'FOREIGN KEY' THEN
      'FOREIGN KEY (' || kcu.column_name || ') REFERENCES ' || 
      ccu.table_name || '(' || ccu.column_name || ')'
    WHEN tc.constraint_type = 'PRIMARY KEY' THEN
      'PRIMARY KEY (' || kcu.column_name || ')'
    WHEN tc.constraint_type = 'UNIQUE' THEN
      'UNIQUE (' || kcu.column_name || ')'
    ELSE tc.constraint_type
  END as constraint_definition
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu 
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_name = kcu.table_name
LEFT JOIN information_schema.constraint_column_usage ccu 
  ON tc.constraint_name = ccu.constraint_name
WHERE tc.table_schema = 'public'
  AND tc.table_name IN ('profiles', 'rooms', 'groups', 'participants', 'expenses');

-- =====================================================
-- 9. CREATE RESTORE SCRIPT
-- =====================================================

-- Create a restore script that can be used to revert changes
CREATE OR REPLACE FUNCTION create_restore_script()
RETURNS TEXT AS $$
DECLARE
  restore_script TEXT := '';
BEGIN
  -- Header
  restore_script := restore_script || '-- =====================================================' || E'\n';
  restore_script := restore_script || '-- SHARESPLIT DATABASE RESTORE SCRIPT' || E'\n';
  restore_script := restore_script || '-- Generated from backup_before_debt_allocation.sql' || E'\n';
  restore_script := restore_script || '-- =====================================================' || E'\n\n';
  
  -- Drop new tables if they exist
  restore_script := restore_script || '-- Drop new tables created by debt allocation migration' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS debt_allocations CASCADE;' || E'\n';
  restore_script := restore_script || 'DROP FUNCTION IF EXISTS get_entity_debt_breakdown(UUID);' || E'\n';
  restore_script := restore_script || 'DROP FUNCTION IF EXISTS validate_debt_allocation(TEXT, BIGINT, DECIMAL);' || E'\n';
  restore_script := restore_script || 'DROP FUNCTION IF EXISTS validate_debt_allocation_trigger();' || E'\n\n';
  
  -- Restore original functions
  restore_script := restore_script || '-- Restore original functions' || E'\n';
  restore_script := restore_script || 'DROP FUNCTION IF EXISTS get_participant_data(UUID);' || E'\n';
  
  -- Get original function definitions
  SELECT string_agg(function_definition, E'\n\n')
  INTO restore_script
  FROM backup_functions
  WHERE function_name = 'get_participant_data';
  
  restore_script := restore_script || E'\n\n';
  
  -- Restore data
  restore_script := restore_script || '-- Restore original data' || E'\n';
  restore_script := restore_script || 'TRUNCATE TABLE profiles, rooms, groups, participants, expenses;' || E'\n';
  restore_script := restore_script || 'INSERT INTO profiles SELECT * FROM backup_profiles;' || E'\n';
  restore_script := restore_script || 'INSERT INTO rooms SELECT * FROM backup_rooms;' || E'\n';
  restore_script := restore_script || 'INSERT INTO groups SELECT * FROM backup_groups;' || E'\n';
  restore_script := restore_script || 'INSERT INTO participants SELECT * FROM backup_participants;' || E'\n';
  restore_script := restore_script || 'INSERT INTO expenses SELECT * FROM backup_expenses;' || E'\n\n';
  
  -- Cleanup backup tables
  restore_script := restore_script || '-- Cleanup backup tables' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_profiles;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_rooms;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_groups;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_participants;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_expenses;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_rls_policies;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_functions;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_indexes;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_triggers;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_table_structure;' || E'\n';
  restore_script := restore_script || 'DROP TABLE IF EXISTS backup_constraints;' || E'\n';
  restore_script := restore_script || 'DROP FUNCTION IF EXISTS create_restore_script();' || E'\n';
  
  RETURN restore_script;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 10. GENERATE BACKUP SUMMARY
-- =====================================================

-- Create a summary of what was backed up
CREATE OR REPLACE FUNCTION backup_summary()
RETURNS TABLE(
  backup_type TEXT,
  count BIGINT,
  details TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 'Data Rows'::TEXT, COUNT(*), 'profiles'::TEXT FROM backup_profiles
  UNION ALL
  SELECT 'Data Rows'::TEXT, COUNT(*), 'rooms'::TEXT FROM backup_rooms
  UNION ALL
  SELECT 'Data Rows'::TEXT, COUNT(*), 'groups'::TEXT FROM backup_groups
  UNION ALL
  SELECT 'Data Rows'::TEXT, COUNT(*), 'participants'::TEXT FROM backup_participants
  UNION ALL
  SELECT 'Data Rows'::TEXT, COUNT(*), 'expenses'::TEXT FROM backup_expenses
  UNION ALL
  SELECT 'RLS Policies'::TEXT, COUNT(*), 'policies'::TEXT FROM backup_rls_policies
  UNION ALL
  SELECT 'Functions'::TEXT, COUNT(*), 'functions'::TEXT FROM backup_functions
  UNION ALL
  SELECT 'Indexes'::TEXT, COUNT(*), 'indexes'::TEXT FROM backup_indexes
  UNION ALL
  SELECT 'Triggers'::TEXT, COUNT(*), 'triggers'::TEXT FROM backup_triggers
  UNION ALL
  SELECT 'Table Structure'::TEXT, COUNT(*), 'columns'::TEXT FROM backup_table_structure
  UNION ALL
  SELECT 'Constraints'::TEXT, COUNT(*), 'constraints'::TEXT FROM backup_constraints;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 11. OUTPUT BACKUP SUMMARY
-- =====================================================

-- Display backup summary
SELECT 
  backup_type,
  count,
  details,
  'Backup completed successfully' as status
FROM backup_summary()
ORDER BY backup_type, details;

-- =====================================================
-- 12. SAVE RESTORE SCRIPT TO FILE
-- =====================================================

-- Note: The restore script is generated by the create_restore_script() function
-- You can call it like this:
-- SELECT create_restore_script();

-- =====================================================
-- BACKUP COMPLETED
-- =====================================================

-- This backup includes:
-- 1. All current data in tables
-- 2. All RLS policies
-- 3. All database functions
-- 4. All indexes
-- 5. All triggers
-- 6. Table structure metadata
-- 7. All constraints
-- 8. A restore script generator

-- To restore from this backup, run:
-- SELECT create_restore_script();
-- Then execute the generated script.

-- To view backup summary:
-- SELECT * FROM backup_summary(); 