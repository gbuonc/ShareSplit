# Enhanced get_participant_data Function

## Overview

The `get_participant_data` function has been enhanced to support both access tokens (UUID format) and invitation codes (6-character alphanumeric format) while maintaining backward compatibility.

## Function Signature

```sql
CREATE OR REPLACE FUNCTION get_participant_data(token_input TEXT)
RETURNS TABLE(
  participant_id integer,
  participant_name text,
  room_id integer,
  room_name text,
  participant_group_id integer,
  group_name text,
  total_expenses numeric,
  total_entities integer,
  total_participants integer,
  expenses_by_groups numeric,
  expenses_by_participants numeric,
  fair_share_by_groups numeric,
  fair_share_by_participants numeric,
  entities jsonb
)
```

## Complete Function Code

```sql
CREATE OR REPLACE FUNCTION get_participant_data(token_input TEXT)
RETURNS TABLE(
  participant_id integer,
  participant_name text,
  room_id integer,
  room_name text,
  participant_group_id integer,
  group_name text,
  total_expenses numeric,
  total_entities integer,
  total_participants integer,
  expenses_by_groups numeric,
  expenses_by_participants numeric,
  fair_share_by_groups numeric,
  fair_share_by_participants numeric,
  entities jsonb
) AS $$
DECLARE
  target_room_id integer;
  target_participant_id integer;
  target_participant_name text;
  target_group_id integer;
  target_group_name text;
  total_expenses_by_groups numeric;
  total_expenses_by_participants numeric;
  total_entities_count integer;
  participant_count integer;
  is_uuid boolean;
BEGIN
  -- Check if token_input looks like a UUID
  is_uuid := token_input ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  
  -- Get basic participant info (support both access_token and invitation_code)
  IF is_uuid THEN
    -- Try access_token first (UUID format)
    SELECT p.room_id, p.id, p.name, p.group_id, g.name
    INTO target_room_id, target_participant_id, target_participant_name, target_group_id, target_group_name
    FROM participants p
    LEFT JOIN groups g ON p.group_id = g.id
    WHERE p.access_token = token_input::uuid
    LIMIT 1;
  ELSE
    -- Try invitation_code (non-UUID format)
    SELECT p.room_id, p.id, p.name, p.group_id, g.name
    INTO target_room_id, target_participant_id, target_participant_name, target_group_id, target_group_name
    FROM participants p
    LEFT JOIN groups g ON p.group_id = g.id
    WHERE p.invitation_code = upper(token_input)
    LIMIT 1;
  END IF;
  
  IF target_room_id IS NULL THEN
    RETURN; -- Exit if no room found for the token
  END IF;
  
  -- Calculate totals and counts
  SELECT 
    COALESCE(SUM(CASE WHEN split_type = 'by_groups' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN split_type = 'by_participants' THEN amount ELSE 0 END), 0)
  INTO total_expenses_by_groups, total_expenses_by_participants
  FROM expenses e
  WHERE e.room_id = target_room_id;
  
  -- Count total entities (groups + individuals) and participants
  SELECT 
    COUNT(DISTINCT CASE WHEN p.group_id IS NOT NULL THEN p.group_id ELSE p.id END)::integer,
    COUNT(DISTINCT p.id)::integer
  INTO total_entities_count, participant_count
  FROM participants p
  WHERE p.room_id = target_room_id;
  
  RETURN QUERY
  WITH room_participants AS (
    SELECT p.id, p.name, p.group_id
    FROM participants p
    WHERE p.room_id = target_room_id
  ),
  group_entities AS (
    SELECT 
      'group_' || g.id as entity_id,
      g.name as entity_name,
      'group' as entity_type,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as spent_by_participants,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as total_spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as total_spent_by_participants,
      ARRAY_AGG(DISTINCT rp.name ORDER BY rp.name) as member_names,
      COUNT(DISTINCT rp.id)::integer as member_count
    FROM groups g
    JOIN room_participants rp ON g.id = rp.group_id
    LEFT JOIN expenses e ON e.paid_by_participant_id = rp.id AND e.room_id = target_room_id
    WHERE g.room_id = target_room_id
    GROUP BY g.id, g.name
  ),
  individual_entities AS (
    SELECT 
      'individual_' || rp.id as entity_id,
      rp.name as entity_name,
      'individual' as entity_type,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as spent_by_participants,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as total_spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as total_spent_by_participants,
      ARRAY[rp.name] as member_names,
      1::integer as member_count
    FROM room_participants rp
    LEFT JOIN expenses e ON e.paid_by_participant_id = rp.id AND e.room_id = target_room_id
    WHERE rp.group_id IS NULL
    GROUP BY rp.id, rp.name
  ),
  all_entities AS (
    SELECT * FROM group_entities
    UNION ALL
    SELECT * FROM individual_entities
  )
  SELECT
    target_participant_id,
    target_participant_name,
    target_room_id,
    (SELECT name FROM rooms WHERE id = target_room_id) as room_name,
    target_group_id,
    target_group_name,
    (SELECT COALESCE(SUM(amount), 0) FROM expenses e WHERE e.room_id = target_room_id) as total_expenses,
    total_entities_count as total_entities,
    participant_count as total_participants,
    total_expenses_by_groups as expenses_by_groups,
    total_expenses_by_participants as expenses_by_participants,
    CASE 
      WHEN total_entities_count > 0 THEN total_expenses_by_groups / total_entities_count
      ELSE 0 
    END as fair_share_by_groups,
    CASE 
      WHEN participant_count > 0 THEN total_expenses_by_participants / participant_count
      ELSE 0 
    END as fair_share_by_participants,
    (SELECT jsonb_agg(to_jsonb(ae.*) || jsonb_build_object('total_spent', ae.spent_by_groups + ae.spent_by_participants)) FROM all_entities ae) as entities
  ;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

## Key Changes Made

### 1. **Parameter Type Change**
- **Before**: `token_input UUID`
- **After**: `token_input TEXT`
- **Reason**: To support both UUID and 6-character invitation codes

### 2. **Token Type Detection**
```sql
-- Check if token_input looks like a UUID
is_uuid := token_input ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
```

### 3. **Conditional Logic**
```sql
IF is_uuid THEN
  -- Try access_token first (UUID format)
  SELECT p.room_id, p.id, p.name, p.group_id, g.name
  INTO target_room_id, target_participant_id, target_participant_name, target_group_id, target_group_name
  FROM participants p
  LEFT JOIN groups g ON p.group_id = g.id
  WHERE p.access_token = token_input::uuid
  LIMIT 1;
ELSE
  -- Try invitation_code (non-UUID format)
  SELECT p.room_id, p.id, p.name, p.group_id, g.name
  INTO target_room_id, target_participant_id, target_participant_name, target_group_id, target_group_name
  FROM participants p
  LEFT JOIN groups g ON p.group_id = g.id
  WHERE p.invitation_code = upper(token_input)
  LIMIT 1;
END IF;
```

## Testing Results

### ✅ **Access Token Tests**
- `c11ff548-9d2f-4e6a-8035-f7dd9ebd3727` → Mario (ID: 99)
- `cafefd41-56a8-486c-bee0-ff19226807d6` → Luigi (ID: 100)

### ✅ **Invitation Code Tests**
- `31A7D6` → Mario (ID: 99)
- `DD8097` → Luigi (ID: 100)

### ✅ **Error Handling Tests**
- Invalid UUID: `00000000-0000-0000-0000-000000000000` → Empty result
- Invalid invitation code: `INVALID` → Empty result

## Backup Strategy

### **Rollback Method**
If needed, the function can be rolled back to the original UUID-only version:

```sql
CREATE OR REPLACE FUNCTION get_participant_data(token_input UUID)
RETURNS TABLE(
  participant_id integer,
  participant_name text,
  room_id integer,
  room_name text,
  participant_group_id integer,
  group_name text,
  total_expenses numeric,
  total_entities integer,
  total_participants integer,
  expenses_by_groups numeric,
  expenses_by_participants numeric,
  fair_share_by_groups numeric,
  fair_share_by_participants numeric,
  entities jsonb
) AS $$
DECLARE
  target_room_id integer;
  target_participant_id integer;
  target_participant_name text;
  target_group_id integer;
  target_group_name text;
  total_expenses_by_groups numeric;
  total_expenses_by_participants numeric;
  total_entities_count integer;
  participant_count integer;
BEGIN
  -- Get basic participant info
  SELECT p.room_id, p.id, p.name, p.group_id, g.name
  INTO target_room_id, target_participant_id, target_participant_name, target_group_id, target_group_name
  FROM participants p
  LEFT JOIN groups g ON p.group_id = g.id
  WHERE p.access_token = token_input
  LIMIT 1;
  
  IF target_room_id IS NULL THEN
    RETURN; -- Exit if no room found for the token
  END IF;
  
  -- Calculate totals and counts
  SELECT 
    COALESCE(SUM(CASE WHEN split_type = 'by_groups' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN split_type = 'by_participants' THEN amount ELSE 0 END), 0)
  INTO total_expenses_by_groups, total_expenses_by_participants
  FROM expenses e
  WHERE e.room_id = target_room_id;
  
  -- Count total entities (groups + individuals) and participants
  SELECT 
    COUNT(DISTINCT CASE WHEN p.group_id IS NOT NULL THEN p.group_id ELSE p.id END)::integer,
    COUNT(DISTINCT p.id)::integer
  INTO total_entities_count, participant_count
  FROM participants p
  WHERE p.room_id = target_room_id;
  
  RETURN QUERY
  WITH room_participants AS (
    SELECT p.id, p.name, p.group_id
    FROM participants p
    WHERE p.room_id = target_room_id
  ),
  group_entities AS (
    SELECT 
      'group_' || g.id as entity_id,
      g.name as entity_name,
      'group' as entity_type,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as spent_by_participants,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as total_spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as total_spent_by_participants,
      ARRAY_AGG(DISTINCT rp.name ORDER BY rp.name) as member_names,
      COUNT(DISTINCT rp.id)::integer as member_count
    FROM groups g
    JOIN room_participants rp ON g.id = rp.group_id
    LEFT JOIN expenses e ON e.paid_by_participant_id = rp.id AND e.room_id = target_room_id
    WHERE g.room_id = target_room_id
    GROUP BY g.id, g.name
  ),
  individual_entities AS (
    SELECT 
      'individual_' || rp.id as entity_id,
      rp.name as entity_name,
      'individual' as entity_type,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as spent_by_participants,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_groups' THEN e.amount ELSE 0 END), 0) as total_spent_by_groups,
      COALESCE(SUM(CASE WHEN e.split_type = 'by_participants' THEN e.amount ELSE 0 END), 0) as total_spent_by_participants,
      ARRAY[rp.name] as member_names,
      1::integer as member_count
    FROM room_participants rp
    LEFT JOIN expenses e ON e.paid_by_participant_id = rp.id AND e.room_id = target_room_id
    WHERE rp.group_id IS NULL
    GROUP BY rp.id, rp.name
  ),
  all_entities AS (
    SELECT * FROM group_entities
    UNION ALL
    SELECT * FROM individual_entities
  )
  SELECT
    target_participant_id,
    target_participant_name,
    target_room_id,
    (SELECT name FROM rooms WHERE id = target_room_id) as room_name,
    target_group_id,
    target_group_name,
    (SELECT COALESCE(SUM(amount), 0) FROM expenses e WHERE e.room_id = target_room_id) as total_expenses,
    total_entities_count as total_entities,
    participant_count as total_participants,
    total_expenses_by_groups as expenses_by_groups,
    total_expenses_by_participants as expenses_by_participants,
    CASE 
      WHEN total_entities_count > 0 THEN total_expenses_by_groups / total_entities_count
      ELSE 0 
    END as fair_share_by_groups,
    CASE 
      WHEN participant_count > 0 THEN total_expenses_by_participants / participant_count
      ELSE 0 
    END as fair_share_by_participants,
    (SELECT jsonb_agg(to_jsonb(ae.*) || jsonb_build_object('total_spent', ae.spent_by_groups + ae.spent_by_participants)) FROM all_entities ae) as entities
  ;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

## Migration History

- **Date**: 2025-01-27
- **Migration Name**: `enhance_get_participant_data_support_both_tokens`
- **Status**: ✅ Applied and tested
- **Backward Compatibility**: ✅ Maintained
- **Breaking Changes**: ❌ None

## Notes

- The function maintains full backward compatibility with existing access token functionality
- All existing frontend code continues to work without modification
- The enhanced function is ready for frontend integration when needed
- Error handling is robust for both valid and invalid tokens 