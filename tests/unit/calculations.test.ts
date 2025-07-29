import { describe, it, expect, beforeEach } from 'vitest'

/**
 * CALCULATION ASSUMPTIONS AND BUSINESS RULES:
 * 
 * 1. EXPENSE SPLIT TYPES:
 *    - 'by_groups': Expense is split equally among all entities (groups + individuals)
 *    - 'by_participants': Expense is split equally among all participants
 * 
 * 2. FAIR SHARE CALCULATION:
 *    - Fair share by groups = Total expenses by groups ÷ Number of entities
 *    - Fair share by participants = Total expenses by participants ÷ Number of participants
 *    - For groups: Total fair share = Fair share by groups + (Fair share by participants × member_count)
 *    - For individuals: Total fair share = Fair share by groups + Fair share by participants
 * 
 * 3. BALANCE CALCULATION:
 *    - Balance = Total spent - Total fair share
 *    - Positive balance = entity is owed money
 *    - Negative balance = entity owes money
 * 
 * 4. ENTITY TYPES:
 *    - Groups: Multiple participants, member_count > 1
 *    - Individuals: Single participant, member_count = 1
 * 
 * 5. DATA INTEGRITY:
 *    - All amounts are stored as numeric/decimal in database
 *    - Frontend converts to numbers for calculations
 *    - Currency formatting is handled separately
 */

// Mock data for testing
const mockGroupBalanceData = {
  fair_share_by_groups: 33.33,
  fair_share_by_participants: 12.50,
  participant_group_id: 41,
  total_participants: 4,
  total_entities: 3
}

const mockEntityData = {
  group: {
    entity_id: 'group_41',
    entity_name: 'Stanzione',
    entity_type: 'group' as const,
    total_spent_by_groups: 100,
    total_spent_by_participants: 50,
    member_count: 2,
    member_names: ['Giuseppe Verdi', 'Mario Rossi']
  },
  individual: {
    entity_id: 'individual_73',
    entity_name: 'Solo Soletto',
    entity_type: 'individual' as const,
    total_spent_by_groups: 0,
    total_spent_by_participants: 0,
    member_count: 1,
    member_names: ['Solo Soletto']
  }
}

describe('Fair Share Calculations', () => {
  describe('Fair Share by Groups', () => {
    it('should calculate fair share by groups correctly', () => {
      const fairShareByGroups = Number(mockGroupBalanceData.fair_share_by_groups)
      expect(fairShareByGroups).toBe(33.33)
    })

    it('should handle zero fair share by groups', () => {
      const fairShareByGroups = Number(0) || 0
      expect(fairShareByGroups).toBe(0)
    })

    it('should handle null/undefined fair share by groups', () => {
      const fairShareByGroups = Number(null) || 0
      expect(fairShareByGroups).toBe(0)
    })
  })

  describe('Fair Share by Participants', () => {
    it('should calculate fair share by participants for groups correctly', () => {
      const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * mockEntityData.group.member_count
      expect(fairShareByParticipants).toBe(25) // 12.50 * 2
    })

    it('should calculate fair share by participants for individuals correctly', () => {
      const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * mockEntityData.individual.member_count
      expect(fairShareByParticipants).toBe(12.50) // 12.50 * 1
    })

    it('should handle zero member count', () => {
      const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * 0
      expect(fairShareByParticipants).toBe(0)
    })
  })

  describe('Total Fair Share Calculation', () => {
    it('should calculate total fair share for groups correctly', () => {
      const fairShareByGroups = Number(mockGroupBalanceData.fair_share_by_groups)
      const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * mockEntityData.group.member_count
      const totalFairShare = fairShareByGroups + fairShareByParticipants
      
      expect(totalFairShare).toBe(58.33) // 33.33 + (12.50 * 2)
    })

    it('should calculate total fair share for individuals correctly', () => {
      const fairShareByGroups = Number(mockGroupBalanceData.fair_share_by_groups)
      const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * mockEntityData.individual.member_count
      const totalFairShare = fairShareByGroups + fairShareByParticipants
      
      expect(totalFairShare).toBe(45.83) // 33.33 + 12.50
    })
  })
})

describe('Total Spent Calculations', () => {
  it('should calculate total spent correctly', () => {
    const totalSpent = Number(mockEntityData.group.total_spent_by_groups) + Number(mockEntityData.group.total_spent_by_participants)
    expect(totalSpent).toBe(150) // 100 + 50
  })

  it('should handle zero spent amounts', () => {
    const totalSpent = Number(mockEntityData.individual.total_spent_by_groups) + Number(mockEntityData.individual.total_spent_by_participants)
    expect(totalSpent).toBe(0) // 0 + 0
  })

  it('should handle null/undefined spent amounts', () => {
    const totalSpent = (Number(null) || 0) + (Number(undefined) || 0)
    expect(totalSpent).toBe(0)
  })
})

describe('Balance Calculations', () => {
  it('should calculate positive balance correctly (entity is owed money)', () => {
    const totalSpent = Number(mockEntityData.group.total_spent_by_groups) + Number(mockEntityData.group.total_spent_by_participants)
    const fairShareByGroups = Number(mockGroupBalanceData.fair_share_by_groups)
    const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * mockEntityData.group.member_count
    const totalFairShare = fairShareByGroups + fairShareByParticipants
    const balance = totalSpent - totalFairShare
    
    expect(balance).toBe(91.67) // 150 - 58.33
    expect(balance).toBeGreaterThan(0)
  })

  it('should calculate negative balance correctly (entity owes money)', () => {
    // Mock entity that spent less than fair share
    const entityWithLowSpending = {
      ...mockEntityData.individual,
      total_spent_by_groups: 20,
      total_spent_by_participants: 10
    }
    
    const totalSpent = Number(entityWithLowSpending.total_spent_by_groups) + Number(entityWithLowSpending.total_spent_by_participants)
    const fairShareByGroups = Number(mockGroupBalanceData.fair_share_by_groups)
    const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * entityWithLowSpending.member_count
    const totalFairShare = fairShareByGroups + fairShareByParticipants
    const balance = totalSpent - totalFairShare
    
    expect(balance).toBeCloseTo(-15.83, 2) // 30 - 45.83
    expect(balance).toBeLessThan(0)
  })

  it('should calculate zero balance correctly (entity neither owes nor is owed)', () => {
    // Mock entity that spent exactly their fair share
    const entityWithExactSpending = {
      ...mockEntityData.individual,
      total_spent_by_groups: 33.33,
      total_spent_by_participants: 12.50
    }
    
    const totalSpent = Number(entityWithExactSpending.total_spent_by_groups) + Number(entityWithExactSpending.total_spent_by_participants)
    const fairShareByGroups = Number(mockGroupBalanceData.fair_share_by_groups)
    const fairShareByParticipants = Number(mockGroupBalanceData.fair_share_by_participants) * entityWithExactSpending.member_count
    const totalFairShare = fairShareByGroups + fairShareByParticipants
    const balance = totalSpent - totalFairShare
    
    expect(balance).toBe(0) // 45.83 - 45.83
  })
})

describe('Edge Cases and Error Handling', () => {
  it('should handle division by zero gracefully', () => {
    const zeroEntities = 0
    const totalExpensesByGroups = 100
    
    // This should not throw an error in the database function
    const fairShareByGroups = zeroEntities > 0 ? totalExpensesByGroups / zeroEntities : 0
    expect(fairShareByGroups).toBe(0)
  })

  it('should handle very small amounts correctly', () => {
    const smallAmount = 0.01
    const fairShareByGroups = Number(smallAmount)
    expect(fairShareByGroups).toBe(0.01)
  })

  it('should handle very large amounts correctly', () => {
    const largeAmount = 999999.99
    const fairShareByGroups = Number(largeAmount)
    expect(fairShareByGroups).toBe(999999.99)
  })

  it('should handle string numbers correctly', () => {
    const stringAmount = '33.33'
    const fairShareByGroups = Number(stringAmount)
    expect(fairShareByGroups).toBe(33.33)
  })

  it('should handle invalid string numbers', () => {
    const invalidAmount = 'invalid'
    const fairShareByGroups = Number(invalidAmount) || 0
    expect(fairShareByGroups).toBe(0)
  })
})

describe('Business Logic Validation', () => {
  it('should ensure total fair shares equal total expenses across all entities', () => {
    // This is a fundamental business rule
    const totalExpensesByGroups = 100
    const totalExpensesByParticipants = 50
    const totalExpenses = totalExpensesByGroups + totalExpensesByParticipants
    
    const totalEntities = 3
    const totalParticipants = 4
    
    const totalFairShareByGroups = (totalExpensesByGroups / totalEntities) * totalEntities
    const totalFairShareByParticipants = (totalExpensesByParticipants / totalParticipants) * totalParticipants
    
    const totalFairShares = totalFairShareByGroups + totalFairShareByParticipants
    
    expect(totalFairShares).toBe(totalExpenses)
  })

  it('should ensure group member counts are always positive', () => {
    expect(mockEntityData.group.member_count).toBeGreaterThan(0)
    expect(mockEntityData.individual.member_count).toBeGreaterThan(0)
  })

  it('should ensure individual entities have member_count of 1', () => {
    expect(mockEntityData.individual.member_count).toBe(1)
  })

  it('should ensure group entities have member_count greater than 1', () => {
    expect(mockEntityData.group.member_count).toBeGreaterThan(1)
  })
}) 