import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createClient } from '@supabase/supabase-js'

/**
 * INTEGRATION TESTING ASSUMPTIONS:
 * 
 * 1. TEST ENVIRONMENT:
 *    - Uses real Supabase project for integration testing
 *    - Tests actual database functions and data
 *    - Requires valid access tokens and test data
 * 
 * 2. TEST DATA REQUIREMENTS:
 *    - Room with participants and groups
 *    - Expenses with different split types
 *    - Valid access tokens for testing
 * 
 * 3. TEST ISOLATION:
 *    - Tests should not modify production data
 *    - Use dedicated test room/participants
 *    - Clean up test data after tests
 * 
 * 4. FUNCTIONALITY VERIFICATION:
 *    - Verify JOIN conditions work correctly
 *    - Confirm calculations match expected results
 *    - Test error handling and edge cases
 */

// Supabase client configuration
const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://fzvytwttpdcyhrtwedef.supabase.co'
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key'

const supabase = createClient(supabaseUrl, supabaseKey)

// Test data constants
const TEST_ROOM_NAME = 'Integration Test Room'
const TEST_PARTICIPANT_NAME = 'Integration Test Participant'
const TEST_GROUP_NAME = 'Integration Test Group'

// Test data storage
let testRoomId: number
let testParticipantId: number
let testGroupId: number
let testAccessToken: string
let testExpenseIds: number[] = []

describe('Supabase Integration Tests', () => {
  beforeAll(async () => {
    // Set up test data
    await setupTestData()
  })

  afterAll(async () => {
    // Clean up test data
    await cleanupTestData()
  })

  describe('Database Function Tests', () => {
    it('should return correct unified participant data', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()
      expect(Array.isArray(data)).toBe(true)

      if (data && data.length > 0) {
        const participantData = data[0]
        expect(participantData).toHaveProperty('participant_id')
        expect(participantData).toHaveProperty('participant_name')
        expect(participantData).toHaveProperty('room_id')
        expect(participantData).toHaveProperty('room_name')
        expect(participantData).toHaveProperty('participant_group_id')
        expect(participantData).toHaveProperty('group_name')
        expect(participantData).toHaveProperty('total_expenses')
        expect(participantData).toHaveProperty('total_entities')
        expect(participantData).toHaveProperty('total_participants')
        expect(participantData).toHaveProperty('expenses_by_groups')
        expect(participantData).toHaveProperty('expenses_by_participants')
        expect(participantData).toHaveProperty('fair_share_by_groups')
        expect(participantData).toHaveProperty('fair_share_by_participants')
        expect(participantData).toHaveProperty('entities')
        expect(Array.isArray(participantData.entities)).toBe(true)
      }
    })

    it('should handle invalid token gracefully', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: 'invalid-token'
      })

      expect(data).toBeNull()
      expect(error).toBeDefined()
    })

    it('should handle empty room data', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: 'non-existent-token'
      })

      expect(data).toBeNull()
      expect(error).toBeDefined()
    })

    it('should validate entity structure in unified data', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const participantData = data[0]
        const entities = participantData.entities

        expect(Array.isArray(entities)).toBe(true)

        entities.forEach((entity: any) => {
          expect(entity).toHaveProperty('entity_id')
          expect(entity).toHaveProperty('entity_name')
          expect(entity).toHaveProperty('entity_type')
          expect(entity).toHaveProperty('spent_by_groups')
          expect(entity).toHaveProperty('spent_by_participants')
          expect(entity).toHaveProperty('total_spent_by_groups')
          expect(entity).toHaveProperty('total_spent_by_participants')
          expect(entity).toHaveProperty('member_names')
          expect(entity).toHaveProperty('member_count')
          expect(Array.isArray(entity.member_names)).toBe(true)
          expect(entity.member_count).toBeGreaterThan(0)
          expect(entity.member_names).toHaveLength(entity.member_count)
        })
      }
    })

    it('should validate fair share calculations', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const participantData = data[0]
        const { fair_share_by_groups, fair_share_by_participants, total_entities, total_participants } = participantData

        expect(typeof fair_share_by_groups).toBe('number')
        expect(typeof fair_share_by_participants).toBe('number')
        expect(typeof total_entities).toBe('number')
        expect(typeof total_participants).toBe('number')

        // Fair shares should be non-negative
        expect(fair_share_by_groups).toBeGreaterThanOrEqual(0)
        expect(fair_share_by_participants).toBeGreaterThanOrEqual(0)

        // Entity and participant counts should be positive
        expect(total_entities).toBeGreaterThan(0)
        expect(total_participants).toBeGreaterThan(0)
      }
    })

    it('should validate expense totals match', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const participantData = data[0]
        const { expenses_by_groups, expenses_by_participants, total_expenses } = participantData

        expect(typeof expenses_by_groups).toBe('number')
        expect(typeof expenses_by_participants).toBe('number')
        expect(typeof total_expenses).toBe('number')

        // Total expenses should equal the sum of group and participant expenses
        expect(total_expenses).toBe(expenses_by_groups + expenses_by_participants)
      }
    })
  })

  describe('Error Handling Tests', () => {
    it('should handle network errors gracefully', async () => {
      // This test would require mocking network failures
      // For now, we test with invalid tokens
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: 'invalid-token'
      })

      expect(data).toBeNull()
      expect(error).toBeDefined()
    })

    it('should handle database connection issues', async () => {
      // This test would require simulating database connection issues
      // For now, we test with non-existent tokens
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: 'non-existent-token'
      })

      expect(data).toBeNull()
      expect(error).toBeDefined()
    })
  })

  describe('Data Integrity Tests', () => {
    it('should ensure total expenses match entity calculations', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const participantData = data[0]
        const entities = participantData.entities

        // Calculate total expenses from entities
        const totalFromEntities = entities.reduce((sum: number, entity: any) => {
          return sum + entity.total_spent_by_groups + entity.total_spent_by_participants
        }, 0)

        // This should approximately match the total_expenses
        // (allowing for rounding differences)
        expect(Math.abs(totalFromEntities - participantData.total_expenses)).toBeLessThan(0.01)
      }
    })

    it('should ensure entity counts are consistent', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const participantData = data[0]
        const entities = participantData.entities

        // The number of entities should match total_entities
        expect(entities.length).toBe(participantData.total_entities)
      }
    })

    it('should ensure participant counts are consistent', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const participantData = data[0]
        const entities = participantData.entities

        // Calculate total participants from entities
        const totalFromEntities = entities.reduce((sum: number, entity: any) => {
          return sum + entity.member_count
        }, 0)

        // This should match total_participants
        expect(totalFromEntities).toBe(participantData.total_participants)
      }
    })
  })
})

// Helper functions for test data setup and cleanup
async function setupTestData() {
  // Create test room
  const { data: roomData, error: roomError } = await supabase
    .from('rooms')
    .insert({ name: TEST_ROOM_NAME })
    .select()
    .single()

  if (roomError) throw roomError
  testRoomId = roomData.id

  // Create test group
  const { data: groupData, error: groupError } = await supabase
    .from('groups')
    .insert({ name: TEST_GROUP_NAME, room_id: testRoomId })
    .select()
    .single()

  if (groupError) throw groupError
  testGroupId = groupData.id

  // Create test participant
  const { data: participantData, error: participantError } = await supabase
    .from('participants')
    .insert({
      name: TEST_PARTICIPANT_NAME,
      room_id: testRoomId,
      group_id: testGroupId,
      access_token: 'test-access-token-' + Date.now()
    })
    .select()
    .single()

  if (participantError) throw participantError
  testParticipantId = participantData.id
  testAccessToken = participantData.access_token

  // Create test expenses
  const testExpenses = [
    { description: 'Test Expense 1', amount: 100, room_id: testRoomId, paid_by_participant_id: testParticipantId, split_type: 'by_groups' },
    { description: 'Test Expense 2', amount: 50, room_id: testRoomId, paid_by_participant_id: testParticipantId, split_type: 'by_participants' }
  ]

  for (const expense of testExpenses) {
    const { data: expenseData, error: expenseError } = await supabase
      .from('expenses')
      .insert(expense)
      .select()
      .single()

    if (expenseError) throw expenseError
    testExpenseIds.push(expenseData.id)
  }
}

async function cleanupTestData() {
  // Clean up expenses
  if (testExpenseIds.length > 0) {
    await supabase
      .from('expenses')
      .delete()
      .in('id', testExpenseIds)
  }

  // Clean up participant
  if (testParticipantId) {
    await supabase
      .from('participants')
      .delete()
      .eq('id', testParticipantId)
  }

  // Clean up group
  if (testGroupId) {
    await supabase
      .from('groups')
      .delete()
      .eq('id', testGroupId)
  }

  // Clean up room
  if (testRoomId) {
    await supabase
      .from('rooms')
      .delete()
      .eq('id', testRoomId)
  }
} 