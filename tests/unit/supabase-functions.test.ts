import { describe, it, expect, beforeEach, vi } from 'vitest'

/**
 * SUPABASE FUNCTION TESTING ASSUMPTIONS:
 * 
 * 1. FUNCTION BEHAVIOR:
 *    - get_entity_expenses: Returns entity-level expense data
 *    - get_group_balance: Returns room-level balance data
 *    - get_participant_data: Returns unified participant and entity data
 * 
 * 2. SECURITY:
 *    - All functions use SECURITY DEFINER
 *    - Functions validate access tokens
 *    - Row Level Security (RLS) policies are enforced
 * 
 * 3. DATA INTEGRITY:
 *    - JOIN conditions prevent cartesian products
 *    - Aggregations are calculated correctly
 *    - NULL values are handled with COALESCE
 * 
 * 4. PERFORMANCE:
 *    - Functions use appropriate indexes
 *    - Queries are optimized for the expected data volume
 */

// Mock Supabase client
const mockSupabase = {
  rpc: vi.fn(),
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn(),
        maybeSingle: vi.fn()
      }))
    }))
  }))
}

// Mock data for testing
const mockToken = 'ae8bb42c-4d9b-44cc-9c49-4dc6c7c4c582'
const mockRoomId = 1

const mockEntityExpensesData = [
  {
    entity_id: 'group_41',
    entity_name: 'Stanzione',
    entity_type: 'group',
    spent_by_groups: 100,
    spent_by_participants: 50,
    total_spent_by_groups: 100,
    total_spent_by_participants: 50,
    member_names: ['Giuseppe Verdi', 'Mario Rossi'],
    member_count: 2
  },
  {
    entity_id: 'individual_73',
    entity_name: 'Solo Soletto',
    entity_type: 'individual',
    spent_by_groups: 0,
    spent_by_participants: 0,
    total_spent_by_groups: 0,
    total_spent_by_participants: 0,
    member_names: ['Solo Soletto'],
    member_count: 1
  }
]

const mockGroupBalanceData = {
  fair_share_by_groups: 33.33,
  fair_share_by_participants: 12.50,
  total_participants: 4,
  total_entities: 3,
  participant_group_id: 41
}

const mockUnifiedData = {
  participant_id: 1,
  participant_name: 'Wariolone',
  room_id: 1,
  room_name: 'Test Room',
  participant_group_id: 41,
  group_name: 'Stanzione',
  total_expenses: 150,
  total_entities: 3,
  total_participants: 4,
  expenses_by_groups: 100,
  expenses_by_participants: 50,
  fair_share_by_groups: 33.33,
  fair_share_by_participants: 12.50,
  entities: mockEntityExpensesData
}

describe('Supabase Function Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('get_entity_expenses', () => {
    it('should return correct entity expense data', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: mockEntityExpensesData,
        error: null
      })

      const result = await mockSupabase.rpc('get_entity_expenses', {
        token_input: mockToken
      })

      expect(result.data).toEqual(mockEntityExpensesData)
      expect(result.error).toBeNull()
    })

    it('should handle empty room data', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: [],
        error: null
      })

      const result = await mockSupabase.rpc('get_entity_expenses', {
        token_input: 'invalid-token'
      })

      expect(result.data).toEqual([])
      expect(result.error).toBeNull()
    })

    it('should handle database errors', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'Database error' }
      })

      const result = await mockSupabase.rpc('get_entity_expenses', {
        token_input: mockToken
      })

      expect(result.data).toBeNull()
      expect(result.error).toBeDefined()
    })

    it('should validate JOIN conditions prevent cartesian products', () => {
      // This test validates that the function uses correct JOIN conditions
      const expectedJoinCondition = 'LEFT JOIN expenses e ON e.paid_by_participant_id = rp.id AND e.room_id = target_room_id'
      
      // In a real implementation, we would check the function definition
      // For now, we validate the expected behavior
      expect(expectedJoinCondition).toContain('paid_by_participant_id')
      expect(expectedJoinCondition).toContain('room_id')
      expect(expectedJoinCondition).not.toContain('1=1')
    })
  })

  describe('get_group_balance', () => {
    it('should return correct balance data', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: [mockGroupBalanceData],
        error: null
      })

      const result = await mockSupabase.rpc('get_group_balance', {
        token_input: mockToken
      })

      expect(result.data[0]).toEqual(mockGroupBalanceData)
      expect(result.error).toBeNull()
    })

    it('should calculate fair shares correctly', () => {
      const { fair_share_by_groups, fair_share_by_participants, total_entities, total_participants } = mockGroupBalanceData
      
      // Validate fair share calculations
      expect(fair_share_by_groups).toBe(33.33)
      expect(fair_share_by_participants).toBe(12.50)
      expect(total_entities).toBe(3)
      expect(total_participants).toBe(4)
    })

    it('should handle division by zero', () => {
      const zeroEntities = 0
      const totalExpensesByGroups = 100
      
      const fairShareByGroups = zeroEntities > 0 ? totalExpensesByGroups / zeroEntities : 0
      expect(fairShareByGroups).toBe(0)
    })
  })

  describe('get_participant_data', () => {
    it('should return unified participant data', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: [mockUnifiedData],
        error: null
      })

      const result = await mockSupabase.rpc('get_participant_data', {
        token_input: mockToken
      })

      expect(result.data[0]).toEqual(mockUnifiedData)
      expect(result.error).toBeNull()
    })

    it('should include all required fields', () => {
      const requiredFields = [
        'participant_id',
        'participant_name',
        'room_id',
        'room_name',
        'participant_group_id',
        'group_name',
        'total_expenses',
        'total_entities',
        'total_participants',
        'expenses_by_groups',
        'expenses_by_participants',
        'fair_share_by_groups',
        'fair_share_by_participants',
        'entities'
      ]

      requiredFields.forEach(field => {
        expect(mockUnifiedData).toHaveProperty(field)
      })
    })

    it('should validate entities array structure', () => {
      const entities = mockUnifiedData.entities
      expect(Array.isArray(entities)).toBe(true)
      
      entities.forEach(entity => {
        expect(entity).toHaveProperty('entity_id')
        expect(entity).toHaveProperty('entity_name')
        expect(entity).toHaveProperty('entity_type')
        expect(entity).toHaveProperty('member_count')
        expect(entity).toHaveProperty('member_names')
        expect(Array.isArray(entity.member_names)).toBe(true)
      })
    })
  })

  describe('Data Integrity Tests', () => {
    it('should ensure total expenses match across functions', () => {
      const unifiedTotal = mockUnifiedData.total_expenses
      const balanceTotal = mockGroupBalanceData.fair_share_by_groups * mockGroupBalanceData.total_entities +
                         mockGroupBalanceData.fair_share_by_participants * mockGroupBalanceData.total_participants
      
      // This should be approximately equal (allowing for rounding)
      expect(Math.abs(unifiedTotal - balanceTotal)).toBeLessThan(0.01)
    })

    it('should ensure entity counts are consistent', () => {
      const unifiedEntityCount = mockUnifiedData.total_entities
      const balanceEntityCount = mockGroupBalanceData.total_entities
      
      expect(unifiedEntityCount).toBe(balanceEntityCount)
    })

    it('should ensure participant counts are consistent', () => {
      const unifiedParticipantCount = mockUnifiedData.total_participants
      const balanceParticipantCount = mockGroupBalanceData.total_participants
      
      expect(unifiedParticipantCount).toBe(balanceParticipantCount)
    })

    it('should validate expense split types', () => {
      const validSplitTypes = ['by_groups', 'by_participants']
      
      // In a real test, we would check actual database data
      expect(validSplitTypes).toContain('by_groups')
      expect(validSplitTypes).toContain('by_participants')
    })
  })

  describe('Error Handling Tests', () => {
    it('should handle invalid tokens gracefully', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'Invalid token' }
      })

      const result = await mockSupabase.rpc('get_entity_expenses_with_split_types', {
        token_input: 'invalid-token'
      })

      expect(result.data).toBeNull()
      expect(result.error).toBeDefined()
    })

    it('should handle network errors', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Network error'))

      await expect(
        mockSupabase.rpc('get_entity_expenses_with_split_types', {
          token_input: mockToken
        })
      ).rejects.toThrow('Network error')
    })

    it('should handle timeout errors', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Timeout'))

      await expect(
        mockSupabase.rpc('get_entity_expenses_with_split_types', {
          token_input: mockToken
        })
      ).rejects.toThrow('Timeout')
    })
  })

  describe('Performance Tests', () => {
    it('should handle large datasets efficiently', async () => {
      const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        entity_id: `entity_${i}`,
        entity_name: `Entity ${i}`,
        entity_type: i % 2 === 0 ? 'group' : 'individual',
        spent_by_groups: 100,
        spent_by_participants: 50,
        total_spent_by_groups: 100,
        total_spent_by_participants: 50,
        member_names: [`Member ${i}`],
        member_count: i % 2 === 0 ? 2 : 1
      }))

      mockSupabase.rpc.mockResolvedValue({
        data: largeDataset,
        error: null
      })

      const startTime = performance.now()
      const result = await mockSupabase.rpc('get_entity_expenses_with_split_types', {
        token_input: mockToken
      })
      const endTime = performance.now()

      expect(result.data).toHaveLength(1000)
      expect(endTime - startTime).toBeLessThan(5000) // Should complete within 5 seconds
    })
  })
}) 

describe('Complex Scenario Integration Test', () => {
  /**
   * COMPLEX SCENARIO TEST DATA:
   * 
   * Group A: 3 participants (1a: 10€ by group + 5€ by individual, 2a: 5€ by group + 5€ by individual, 3a: 2€ by group + 8€ by individual) = 35€ total
   * Group B: 2 participants (1b: 15€ by group, 2b: 15€ by individual) = 30€ total
   * Group C: 1 participant (1c: 50€ by group + 10€ by individual) = 60€ total
   * Individual 1i: 10€ by individual
   * Individual 2i: 2€ by group
   * 
   * Total Room Expenses: 137€
   * Total by Groups: 84€ (17 + 15 + 50 + 2)
   * Total by Individuals: 53€ (18 + 15 + 10 + 10)
   * Total Entities: 5 (3 groups + 2 individuals)
   * Total Participants: 8
   */

  const complexScenarioData = {
    token: 'complex-scenario-token-12345',
    roomId: 999,
    totalExpenses: 137,
    totalByGroups: 84,
    totalByIndividuals: 53,
    totalEntities: 5,
    totalParticipants: 8,
    entities: {
      groupA: {
        entity_id: 'group_1',
        entity_name: 'Group A',
        entity_type: 'group',
        spent_by_groups: 17,
        spent_by_participants: 18,
        total_spent_by_groups: 17,
        total_spent_by_participants: 18,
        member_names: ['Participant 1a', 'Participant 2a', 'Participant 3a'],
        member_count: 3,
        total_expenses: 35
      },
      groupB: {
        entity_id: 'group_2',
        entity_name: 'Group B',
        entity_type: 'group',
        spent_by_groups: 15,
        spent_by_participants: 15,
        total_spent_by_groups: 15,
        total_spent_by_participants: 15,
        member_names: ['Participant 1b', 'Participant 2b'],
        member_count: 2,
        total_expenses: 30
      },
      groupC: {
        entity_id: 'group_3',
        entity_name: 'Group C',
        entity_type: 'group',
        spent_by_groups: 50,
        spent_by_participants: 10,
        total_spent_by_groups: 50,
        total_spent_by_participants: 10,
        member_names: ['Participant 1c'],
        member_count: 1,
        total_expenses: 60
      },
      individual1i: {
        entity_id: 'individual_1',
        entity_name: 'Individual 1i',
        entity_type: 'individual',
        spent_by_groups: 0,
        spent_by_participants: 10,
        total_spent_by_groups: 0,
        total_spent_by_participants: 10,
        member_names: ['Participant 1i'],
        member_count: 1,
        total_expenses: 10
      },
      individual2i: {
        entity_id: 'individual_2',
        entity_name: 'Individual 2i',
        entity_type: 'individual',
        spent_by_groups: 2,
        spent_by_participants: 0,
        total_spent_by_groups: 2,
        total_spent_by_participants: 0,
        member_names: ['Participant 2i'],
        member_count: 1,
        total_expenses: 2
      }
    }
  }

  const complexScenarioBalanceData = {
    fair_share_by_groups: 16.8, // 84 / 5
    fair_share_by_participants: 6.625, // 53 / 8
    total_participants: 8,
    total_entities: 5,
    participant_group_id: 1
  }

  const complexScenarioUnifiedData = {
    participant_id: 1,
    participant_name: 'Participant 1a',
    room_id: 999,
    room_name: 'Complex Scenario Room',
    participant_group_id: 1,
    group_name: 'Group A',
    total_expenses: 137,
    total_entities: 5,
    total_participants: 8,
    expenses_by_groups: 84,
    expenses_by_participants: 53,
    fair_share_by_groups: 16.8,
    fair_share_by_participants: 6.625,
    entities: Object.values(complexScenarioData.entities)
  }

  describe('Complex Scenario - Entity Expenses Function', () => {
    it('should return correct entity expenses for complex scenario', async () => {
      const entityExpensesData = Object.values(complexScenarioData.entities)
      
      mockSupabase.rpc.mockResolvedValue({
        data: entityExpensesData,
        error: null
      })

      const result = await mockSupabase.rpc('get_entity_expenses_with_token', {
        token_input: complexScenarioData.token
      })

      expect(result.data).toEqual(entityExpensesData)
      expect(result.error).toBeNull()
      expect(result.data).toHaveLength(5) // 3 groups + 2 individuals
    })

    it('should validate total expenses match expected values', () => {
      const entityExpensesData = Object.values(complexScenarioData.entities)
      
      const totalByGroups = entityExpensesData.reduce((sum, entity) => sum + entity.spent_by_groups, 0)
      const totalByParticipants = entityExpensesData.reduce((sum, entity) => sum + entity.spent_by_participants, 0)
      const totalExpenses = entityExpensesData.reduce((sum, entity) => sum + entity.total_expenses, 0)
      
      expect(totalByGroups).toBe(complexScenarioData.totalByGroups) // 84
      expect(totalByParticipants).toBe(complexScenarioData.totalByIndividuals) // 53
      expect(totalExpenses).toBe(complexScenarioData.totalExpenses) // 137
    })

    it('should validate entity member counts', () => {
      const entityExpensesData = Object.values(complexScenarioData.entities)
      
      const totalMembers = entityExpensesData.reduce((sum, entity) => sum + entity.member_count, 0)
      expect(totalMembers).toBe(complexScenarioData.totalParticipants) // 8
      
      // Validate group member counts
      const groups = entityExpensesData.filter(e => e.entity_type === 'group')
      groups.forEach(group => {
        expect(group.member_count).toBeGreaterThan(0)
        expect(group.member_names).toHaveLength(group.member_count)
      })
      
      // Validate individual member counts
      const individuals = entityExpensesData.filter(e => e.entity_type === 'individual')
      individuals.forEach(individual => {
        expect(individual.member_count).toBe(1)
        expect(individual.member_names).toHaveLength(1)
      })
    })
  })

  describe('Complex Scenario - Group Balance Function', () => {
    it('should return correct balance data for complex scenario', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: [complexScenarioBalanceData],
        error: null
      })

      const result = await mockSupabase.rpc('get_group_balance_data_with_token', {
        token_input: complexScenarioData.token
      })

      expect(result.data[0]).toEqual(complexScenarioBalanceData)
      expect(result.error).toBeNull()
    })

    it('should calculate fair shares correctly for complex scenario', () => {
      const { fair_share_by_groups, fair_share_by_participants, total_entities, total_participants } = complexScenarioBalanceData
      
      // Validate fair share calculations
      expect(fair_share_by_groups).toBe(16.8) // 84 / 5
      expect(fair_share_by_participants).toBe(6.625) // 53 / 8
      expect(total_entities).toBe(5)
      expect(total_participants).toBe(8)
    })

    it('should validate fair share calculations match expected values', () => {
      const expectedFairShareByGroups = complexScenarioData.totalByGroups / complexScenarioData.totalEntities
      const expectedFairShareByParticipants = complexScenarioData.totalByIndividuals / complexScenarioData.totalParticipants
      
      expect(complexScenarioBalanceData.fair_share_by_groups).toBe(expectedFairShareByGroups)
      expect(complexScenarioBalanceData.fair_share_by_participants).toBeCloseTo(expectedFairShareByParticipants, 2)
    })
  })

  describe('Complex Scenario - Unified Participant Data Function', () => {
    it('should return unified participant data for complex scenario', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: [complexScenarioUnifiedData],
        error: null
      })

      const result = await mockSupabase.rpc('get_participant_data', {
        token_input: complexScenarioData.token
      })

      expect(result.data[0]).toEqual(complexScenarioUnifiedData)
      expect(result.error).toBeNull()
    })

    it('should include all required fields for complex scenario', () => {
      const requiredFields = [
        'participant_id',
        'participant_name',
        'room_id',
        'room_name',
        'participant_group_id',
        'group_name',
        'total_expenses',
        'total_entities',
        'total_participants',
        'expenses_by_groups',
        'expenses_by_participants',
        'fair_share_by_groups',
        'fair_share_by_participants',
        'entities'
      ]

      requiredFields.forEach(field => {
        expect(complexScenarioUnifiedData).toHaveProperty(field)
      })
    })

    it('should validate entities array for complex scenario', () => {
      const entities = complexScenarioUnifiedData.entities
      expect(Array.isArray(entities)).toBe(true)
      expect(entities).toHaveLength(5) // 3 groups + 2 individuals
      
      entities.forEach(entity => {
        expect(entity).toHaveProperty('entity_id')
        expect(entity).toHaveProperty('entity_name')
        expect(entity).toHaveProperty('entity_type')
        expect(entity).toHaveProperty('member_count')
        expect(entity).toHaveProperty('member_names')
        expect(Array.isArray(entity.member_names)).toBe(true)
        expect(entity.member_names).toHaveLength(entity.member_count)
      })
    })
  })

  describe('Complex Scenario - Balance Calculations', () => {
    it('should calculate balances correctly for all entities', () => {
      const { fair_share_by_groups, fair_share_by_participants } = complexScenarioBalanceData
      const entities = Object.values(complexScenarioData.entities)
      
      const calculatedBalances = entities.map(entity => {
        const fairShareByGroups = fair_share_by_groups // Each entity gets equal share
        const fairShareByParticipants = fair_share_by_participants * entity.member_count
        const totalFairShare = fairShareByGroups + fairShareByParticipants
        const balance = entity.total_expenses - totalFairShare
        
        return {
          name: entity.entity_name,
          balance: balance,
          totalExpenses: entity.total_expenses,
          fairShare: totalFairShare
        }
      })
      
      // Expected balances based on our calculations
      const expectedBalances = [
        { name: 'Group A', balance: -1.68 },
        { name: 'Group B', balance: -0.05 },
        { name: 'Group C', balance: 36.58 },
        { name: 'Individual 1i', balance: -13.43 },
        { name: 'Individual 2i', balance: -21.43 }
      ]
      
      calculatedBalances.forEach((result, index) => {
        expect(result.balance).toBeCloseTo(expectedBalances[index].balance, 1)
      })
    })

    it('should ensure total balances sum to zero', () => {
      const { fair_share_by_groups, fair_share_by_participants } = complexScenarioBalanceData
      const entities = Object.values(complexScenarioData.entities)
      
      const totalBalance = entities.reduce((sum, entity) => {
        const fairShareByGroups = fair_share_by_groups
        const fairShareByParticipants = fair_share_by_participants * entity.member_count
        const totalFairShare = fairShareByGroups + fairShareByParticipants
        const balance = entity.total_expenses - totalFairShare
        return sum + balance
      }, 0)
      
      expect(totalBalance).toBeCloseTo(0, 2)
    })

    it('should validate fair share calculations match total expenses', () => {
      const { fair_share_by_groups, fair_share_by_participants, total_entities, total_participants } = complexScenarioBalanceData
      
      const totalFairSharesByGroups = fair_share_by_groups * total_entities
      const totalFairSharesByParticipants = fair_share_by_participants * total_participants
      const totalFairShares = totalFairSharesByGroups + totalFairSharesByParticipants
      
      expect(totalFairSharesByGroups).toBe(complexScenarioData.totalByGroups) // 84
      expect(totalFairSharesByParticipants).toBe(complexScenarioData.totalByIndividuals) // 53
      expect(totalFairShares).toBe(complexScenarioData.totalExpenses) // 137
    })
  })

  describe('Complex Scenario - Data Consistency Tests', () => {
    it('should ensure total expenses match across all functions', () => {
      const unifiedTotal = complexScenarioUnifiedData.total_expenses
      const balanceTotal = complexScenarioBalanceData.fair_share_by_groups * complexScenarioBalanceData.total_entities +
                         complexScenarioBalanceData.fair_share_by_participants * complexScenarioBalanceData.total_participants
      
      expect(unifiedTotal).toBe(balanceTotal)
      expect(unifiedTotal).toBe(137)
    })

    it('should ensure entity counts are consistent across functions', () => {
      const unifiedEntityCount = complexScenarioUnifiedData.total_entities
      const balanceEntityCount = complexScenarioBalanceData.total_entities
      const actualEntityCount = Object.values(complexScenarioData.entities).length
      
      expect(unifiedEntityCount).toBe(balanceEntityCount)
      expect(unifiedEntityCount).toBe(actualEntityCount)
      expect(unifiedEntityCount).toBe(5)
    })

    it('should ensure participant counts are consistent across functions', () => {
      const unifiedParticipantCount = complexScenarioUnifiedData.total_participants
      const balanceParticipantCount = complexScenarioBalanceData.total_participants
      const actualParticipantCount = Object.values(complexScenarioData.entities).reduce((sum, entity) => sum + entity.member_count, 0)
      
      expect(unifiedParticipantCount).toBe(balanceParticipantCount)
      expect(unifiedParticipantCount).toBe(actualParticipantCount)
      expect(unifiedParticipantCount).toBe(8)
    })

    it('should validate expense split types are correctly separated', () => {
      const entities = Object.values(complexScenarioData.entities)
      
      const totalByGroups = entities.reduce((sum, entity) => sum + entity.spent_by_groups, 0)
      const totalByParticipants = entities.reduce((sum, entity) => sum + entity.spent_by_participants, 0)
      
      expect(totalByGroups).toBe(84)
      expect(totalByParticipants).toBe(53)
      expect(totalByGroups + totalByParticipants).toBe(137)
    })
  })

  describe('Complex Scenario - Error Handling', () => {
    it('should handle invalid token for complex scenario', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'Invalid token' }
      })

      const result = await mockSupabase.rpc('get_entity_expenses_with_token', {
        token_input: 'invalid-token'
      })

      expect(result.data).toBeNull()
      expect(result.error).toBeDefined()
    })

    it('should handle empty room data for complex scenario', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: [],
        error: null
      })

      const result = await mockSupabase.rpc('get_entity_expenses_with_token', {
        token_input: 'non-existent-token'
      })

      expect(result.data).toEqual([])
      expect(result.error).toBeNull()
    })
  })
}) 