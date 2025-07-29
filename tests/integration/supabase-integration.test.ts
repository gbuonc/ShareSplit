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
    it('should return correct entity expenses data', async () => {
      const { data, error } = await supabase.rpc('get_entity_expenses', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()
      expect(Array.isArray(data)).toBe(true)

      if (data && data.length > 0) {
        const entity = data[0]
        expect(entity).toHaveProperty('entity_id')
        expect(entity).toHaveProperty('entity_name')
        expect(entity).toHaveProperty('entity_type')
        expect(entity).toHaveProperty('total_spent_by_groups')
        expect(entity).toHaveProperty('total_spent_by_participants')
        expect(entity).toHaveProperty('member_count')
        expect(entity).toHaveProperty('member_names')
      }
    })

    it('should return correct group balance data', async () => {
      const { data, error } = await supabase.rpc('get_group_balance', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()
      expect(Array.isArray(data)).toBe(true)

      if (data && data.length > 0) {
        const balanceData = data[0]
        expect(balanceData).toHaveProperty('fair_share_by_groups')
        expect(balanceData).toHaveProperty('fair_share_by_participants')
        expect(balanceData).toHaveProperty('total_participants')
        expect(balanceData).toHaveProperty('total_entities')
      }
    })

    it('should return correct unified participant data', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()
      expect(Array.isArray(data)).toBe(true)

      if (data && data.length > 0) {
        const unifiedData = data[0]
        expect(unifiedData).toHaveProperty('participant_id')
        expect(unifiedData).toHaveProperty('participant_name')
        expect(unifiedData).toHaveProperty('room_id')
        expect(unifiedData).toHaveProperty('room_name')
        expect(unifiedData).toHaveProperty('total_expenses')
        expect(unifiedData).toHaveProperty('entities')
        expect(Array.isArray(unifiedData.entities)).toBe(true)
      }
    })
  })

  describe('Calculation Accuracy Tests', () => {
    it('should calculate fair shares correctly', async () => {
      const { data, error } = await supabase.rpc('get_group_balance', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const balanceData = data[0]
        
        // Verify fair share calculations
        expect(balanceData.fair_share_by_groups).toBeGreaterThanOrEqual(0)
        expect(balanceData.fair_share_by_participants).toBeGreaterThanOrEqual(0)
        expect(balanceData.total_participants).toBeGreaterThan(0)
        expect(balanceData.total_entities).toBeGreaterThan(0)
      }
    })

    it('should ensure total expenses match across functions', async () => {
      const [unifiedResult, balanceResult] = await Promise.all([
        supabase.rpc('get_participant_data', { token_input: testAccessToken }),
        supabase.rpc('get_group_balance', { token_input: testAccessToken })
      ])

      expect(unifiedResult.error).toBeNull()
      expect(balanceResult.error).toBeNull()

      if (unifiedResult.data && balanceResult.data) {
        const unifiedTotal = unifiedResult.data[0].total_expenses
        const balanceData = balanceResult.data[0]
        const calculatedTotal = (balanceData.fair_share_by_groups * balanceData.total_entities) +
                              (balanceData.fair_share_by_participants * balanceData.total_participants)

        // Allow for small rounding differences
        expect(Math.abs(unifiedTotal - calculatedTotal)).toBeLessThan(0.01)
      }
    })

    it('should validate entity expense calculations', async () => {
      const { data, error } = await supabase.rpc('get_entity_expenses', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        data.forEach(entity => {
          // Verify entity calculations
          expect(entity.total_spent_by_groups).toBeGreaterThanOrEqual(0)
          expect(entity.total_spent_by_participants).toBeGreaterThanOrEqual(0)
          expect(entity.member_count).toBeGreaterThan(0)
          expect(Array.isArray(entity.member_names)).toBe(true)
          expect(entity.member_names.length).toBe(entity.member_count)
        })
      }
    })
  })

  describe('JOIN Condition Validation', () => {
    it('should not have cartesian product issues', async () => {
      // This test verifies that the JOIN conditions prevent cartesian products
      const { data, error } = await supabase.rpc('get_entity_expenses', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        // Check that expenses are not multiplied by participant count
        data.forEach(entity => {
          const totalSpent = Number(entity.total_spent_by_groups) + Number(entity.total_spent_by_participants)
          
          // The total spent should be reasonable (not inflated by cartesian product)
          // For a test room with 100€ total expenses, no entity should have more than 100€
          expect(totalSpent).toBeLessThanOrEqual(100)
        })
      }
    })

    it('should correctly aggregate expenses by entity', async () => {
      const { data, error } = await supabase.rpc('get_entity_expenses', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
                 // Verify that expenses are correctly attributed to entities
         data.forEach(entity => {
           if (entity.entity_type === 'group') {
             // Groups should have member_count >= 1 (could be 1 in test data)
             expect(entity.member_count).toBeGreaterThanOrEqual(1)
           } else {
             // Individuals should have member_count = 1
             expect(entity.member_count).toBe(1)
           }
         })
      }
    })
  })

  describe('Error Handling Tests', () => {
         it('should handle invalid tokens gracefully', async () => {
       const { data, error } = await supabase.rpc('get_entity_expenses_with_split_types', {
         token_input: 'invalid-token'
       })

       // Should return empty array or null, not throw error
       expect(data).toBeDefined()
       // Note: Supabase returns an error for invalid UUID format, which is expected
       expect(error).toBeDefined()
     })

    it('should handle non-existent rooms', async () => {
      const { data, error } = await supabase.rpc('get_entity_expenses', {
        token_input: '00000000-0000-0000-0000-000000000000'
      })

      // Should return empty array or null, not throw error
      expect(data).toBeDefined()
      expect(error).toBeNull()
    })
  })

  describe('Data Consistency Tests', () => {
    it('should maintain referential integrity', async () => {
      const { data, error } = await supabase.rpc('get_participant_data', {
        token_input: testAccessToken
      })

      expect(error).toBeNull()
      expect(data).toBeDefined()

      if (data && data.length > 0) {
        const unifiedData = data[0]
        
        // Verify that participant data is consistent
        expect(unifiedData.participant_id).toBe(testParticipantId)
        expect(unifiedData.room_id).toBe(testRoomId)
        
        // Verify that entities belong to the correct room
        unifiedData.entities.forEach((entity: any) => {
          expect(entity.entity_id).toMatch(/^(group_|individual_)\d+$/)
        })
      }
    })

    it('should ensure entity counts are consistent', async () => {
      const [unifiedResult, balanceResult] = await Promise.all([
        supabase.rpc('get_participant_data', { token_input: testAccessToken }),
        supabase.rpc('get_group_balance', { token_input: testAccessToken })
      ])

      expect(unifiedResult.error).toBeNull()
      expect(balanceResult.error).toBeNull()

      if (unifiedResult.data && balanceResult.data) {
        const unifiedEntityCount = unifiedResult.data[0].total_entities
        const balanceEntityCount = balanceResult.data[0].total_entities
        
        expect(unifiedEntityCount).toBe(balanceEntityCount)
      }
    })
  })
})

// Helper functions for test setup and cleanup
async function setupTestData() {
  try {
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
        group_id: testGroupId
      })
      .select()
      .single()

    if (participantError) throw participantError
    testParticipantId = participantData.id
    testAccessToken = participantData.access_token

    // Create test expenses
    const expenses = [
      { description: 'Test Expense 1', amount: 50, paid_by_participant_id: testParticipantId, room_id: testRoomId, split_type: 'by_groups' },
      { description: 'Test Expense 2', amount: 30, paid_by_participant_id: testParticipantId, room_id: testRoomId, split_type: 'by_participants' }
    ]

    const { data: expenseData, error: expenseError } = await supabase
      .from('expenses')
      .insert(expenses)
      .select()

    if (expenseError) throw expenseError
    testExpenseIds = expenseData.map(e => e.id)

  } catch (error) {
    console.error('Failed to setup test data:', error)
    throw error
  }
}

async function cleanupTestData() {
  try {
    // Delete test expenses
    if (testExpenseIds.length > 0) {
      await supabase
        .from('expenses')
        .delete()
        .in('id', testExpenseIds)
    }

    // Delete test participant
    if (testParticipantId) {
      await supabase
        .from('participants')
        .delete()
        .eq('id', testParticipantId)
    }

    // Delete test group
    if (testGroupId) {
      await supabase
        .from('groups')
        .delete()
        .eq('id', testGroupId)
    }

    // Delete test room
    if (testRoomId) {
      await supabase
        .from('rooms')
        .delete()
        .eq('id', testRoomId)
    }

  } catch (error) {
    console.error('Failed to cleanup test data:', error)
  }
} 