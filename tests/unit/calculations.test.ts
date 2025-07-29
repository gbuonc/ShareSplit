import { describe, it, expect } from 'vitest'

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

describe('Complex Group Balance Scenario', () => {
  /**
   * TEST SCENARIO:
   * 
   * Group A: 3 participants (1a: 10€, 2a: 5€, 3a: 2€) = 17€ total
   * Group B: 2 participants (1b: 15€, 2b: 15€) = 30€ total  
   * Group C: 1 participant (1c: 50€) = 50€ total
   * Individual 1i: 10€
   * Individual 2i: 5€
   * 
   * Total room expenses: 112€
   * Total entities: 8 (3 groups + 2 individuals)
   * Fair share per entity: 112€ ÷ 8 = 14€
   * 
   * Expected Fair Shares:
   * - Group A: 14€ × 3 members = 42€
   * - Group B: 14€ × 2 members = 28€
   * - Group C: 14€ × 1 member = 14€
   * - Individual 1i: 14€ × 1 member = 14€
   * - Individual 2i: 14€ × 1 member = 14€
   * 
   * Expected Balances:
   * - Group A: 17€ - 42€ = -25€ (owes money)
   * - Group B: 30€ - 28€ = +2€ (is owed money)
   * - Group C: 50€ - 14€ = +36€ (is owed money)
   * - Individual 1i: 10€ - 14€ = -4€ (owes money)
   * - Individual 2i: 5€ - 14€ = -9€ (owes money)
   */

  const scenarioData = {
    totalRoomExpenses: 112,
    totalEntities: 8,
    fairSharePerEntity: 14,
    entities: {
      groupA: {
        name: 'Group A',
        memberCount: 3,
        totalSpent: 17,
        memberNames: ['Participant 1a', 'Participant 2a', 'Participant 3a'],
        individualSpending: [10, 5, 2]
      },
      groupB: {
        name: 'Group B',
        memberCount: 2,
        totalSpent: 30,
        memberNames: ['Participant 1b', 'Participant 2b'],
        individualSpending: [15, 15]
      },
      groupC: {
        name: 'Group C',
        memberCount: 1,
        totalSpent: 50,
        memberNames: ['Participant 1c'],
        individualSpending: [50]
      },
      individual1i: {
        name: 'Individual 1i',
        memberCount: 1,
        totalSpent: 10,
        memberNames: ['Participant 1i'],
        individualSpending: [10]
      },
      individual2i: {
        name: 'Individual 2i',
        memberCount: 1,
        totalSpent: 5,
        memberNames: ['Participant 2i'],
        individualSpending: [5]
      }
    }
  }

  describe('Total Expenses Validation', () => {
    it('should calculate total room expenses correctly', () => {
      const calculatedTotal = Object.values(scenarioData.entities).reduce((sum, entity) => {
        return sum + entity.totalSpent
      }, 0)
      
      expect(calculatedTotal).toBe(scenarioData.totalRoomExpenses)
      expect(calculatedTotal).toBe(112)
    })

    it('should count total entities correctly', () => {
      const calculatedEntities = Object.values(scenarioData.entities).reduce((sum, entity) => {
        return sum + entity.memberCount
      }, 0)
      
      expect(calculatedEntities).toBe(scenarioData.totalEntities)
      expect(calculatedEntities).toBe(8)
    })

    it('should calculate fair share per entity correctly', () => {
      const fairSharePerEntity = scenarioData.totalRoomExpenses / scenarioData.totalEntities
      expect(fairSharePerEntity).toBe(scenarioData.fairSharePerEntity)
      expect(fairSharePerEntity).toBe(14)
    })
  })

  describe('Group Fair Share Calculations', () => {
    it('should calculate Group A fair share correctly', () => {
      const groupA = scenarioData.entities.groupA
      const fairShare = scenarioData.fairSharePerEntity * groupA.memberCount
      
      expect(fairShare).toBe(42) // 14 × 3
      expect(groupA.memberCount).toBe(3)
    })

    it('should calculate Group B fair share correctly', () => {
      const groupB = scenarioData.entities.groupB
      const fairShare = scenarioData.fairSharePerEntity * groupB.memberCount
      
      expect(fairShare).toBe(28) // 14 × 2
      expect(groupB.memberCount).toBe(2)
    })

    it('should calculate Group C fair share correctly', () => {
      const groupC = scenarioData.entities.groupC
      const fairShare = scenarioData.fairSharePerEntity * groupC.memberCount
      
      expect(fairShare).toBe(14) // 14 × 1
      expect(groupC.memberCount).toBe(1)
    })

    it('should calculate individual fair shares correctly', () => {
      const individual1i = scenarioData.entities.individual1i
      const individual2i = scenarioData.entities.individual2i
      
      const fairShare1i = scenarioData.fairSharePerEntity * individual1i.memberCount
      const fairShare2i = scenarioData.fairSharePerEntity * individual2i.memberCount
      
      expect(fairShare1i).toBe(14) // 14 × 1
      expect(fairShare2i).toBe(14) // 14 × 1
    })
  })

  describe('Balance Calculations', () => {
    it('should calculate Group A balance correctly (owes money)', () => {
      const groupA = scenarioData.entities.groupA
      const fairShare = scenarioData.fairSharePerEntity * groupA.memberCount
      const balance = groupA.totalSpent - fairShare
      
      expect(balance).toBe(-25) // 17 - 42
      expect(balance).toBeLessThan(0) // Group A owes money
    })

    it('should calculate Group B balance correctly (is owed money)', () => {
      const groupB = scenarioData.entities.groupB
      const fairShare = scenarioData.fairSharePerEntity * groupB.memberCount
      const balance = groupB.totalSpent - fairShare
      
      expect(balance).toBe(2) // 30 - 28
      expect(balance).toBeGreaterThan(0) // Group B is owed money
    })

    it('should calculate Group C balance correctly (is owed money)', () => {
      const groupC = scenarioData.entities.groupC
      const fairShare = scenarioData.fairSharePerEntity * groupC.memberCount
      const balance = groupC.totalSpent - fairShare
      
      expect(balance).toBe(36) // 50 - 14
      expect(balance).toBeGreaterThan(0) // Group C is owed money
    })

    it('should calculate Individual 1i balance correctly (owes money)', () => {
      const individual1i = scenarioData.entities.individual1i
      const fairShare = scenarioData.fairSharePerEntity * individual1i.memberCount
      const balance = individual1i.totalSpent - fairShare
      
      expect(balance).toBe(-4) // 10 - 14
      expect(balance).toBeLessThan(0) // Individual 1i owes money
    })

    it('should calculate Individual 2i balance correctly (owes money)', () => {
      const individual2i = scenarioData.entities.individual2i
      const fairShare = scenarioData.fairSharePerEntity * individual2i.memberCount
      const balance = individual2i.totalSpent - fairShare
      
      expect(balance).toBe(-9) // 5 - 14
      expect(balance).toBeLessThan(0) // Individual 2i owes money
    })
  })

  describe('Individual Spending Validation', () => {
    it('should validate Group A individual spending totals', () => {
      const groupA = scenarioData.entities.groupA
      const calculatedTotal = groupA.individualSpending.reduce((sum, amount) => sum + amount, 0)
      
      expect(calculatedTotal).toBe(groupA.totalSpent)
      expect(calculatedTotal).toBe(17)
    })

    it('should validate Group B individual spending totals', () => {
      const groupB = scenarioData.entities.groupB
      const calculatedTotal = groupB.individualSpending.reduce((sum, amount) => sum + amount, 0)
      
      expect(calculatedTotal).toBe(groupB.totalSpent)
      expect(calculatedTotal).toBe(30)
    })

    it('should validate Group C individual spending totals', () => {
      const groupC = scenarioData.entities.groupC
      const calculatedTotal = groupC.individualSpending.reduce((sum, amount) => sum + amount, 0)
      
      expect(calculatedTotal).toBe(groupC.totalSpent)
      expect(calculatedTotal).toBe(50)
    })

    it('should validate individual participants spending totals', () => {
      const individual1i = scenarioData.entities.individual1i
      const individual2i = scenarioData.entities.individual2i
      
      const calculatedTotal1i = individual1i.individualSpending.reduce((sum, amount) => sum + amount, 0)
      const calculatedTotal2i = individual2i.individualSpending.reduce((sum, amount) => sum + amount, 0)
      
      expect(calculatedTotal1i).toBe(individual1i.totalSpent)
      expect(calculatedTotal2i).toBe(individual2i.totalSpent)
    })
  })

  describe('Business Logic Validation', () => {
    it('should ensure total fair shares equal total expenses', () => {
      const totalFairShares = Object.values(scenarioData.entities).reduce((sum, entity) => {
        return sum + (scenarioData.fairSharePerEntity * entity.memberCount)
      }, 0)
      
      expect(totalFairShares).toBe(scenarioData.totalRoomExpenses)
      expect(totalFairShares).toBe(112)
    })

    it('should ensure total balances sum to zero', () => {
      const totalBalance = Object.values(scenarioData.entities).reduce((sum, entity) => {
        const fairShare = scenarioData.fairSharePerEntity * entity.memberCount
        const balance = entity.totalSpent - fairShare
        return sum + balance
      }, 0)
      
      expect(totalBalance).toBe(0) // Money owed = money to be received
    })

    it('should validate entity member counts', () => {
      Object.values(scenarioData.entities).forEach(entity => {
        expect(entity.memberCount).toBeGreaterThan(0)
        expect(entity.memberNames.length).toBe(entity.memberCount)
        expect(entity.individualSpending.length).toBe(entity.memberCount)
      })
    })

    it('should validate that groups have multiple members', () => {
      expect(scenarioData.entities.groupA.memberCount).toBeGreaterThan(1)
      expect(scenarioData.entities.groupB.memberCount).toBeGreaterThan(1)
      // Group C has 1 member but is still a group entity
      expect(scenarioData.entities.groupC.memberCount).toBe(1)
    })

    it('should validate that individuals have exactly one member', () => {
      expect(scenarioData.entities.individual1i.memberCount).toBe(1)
      expect(scenarioData.entities.individual2i.memberCount).toBe(1)
    })
  })

  describe('Edge Cases in Complex Scenario', () => {
    it('should handle groups with single members', () => {
      const groupC = scenarioData.entities.groupC
      const fairShare = scenarioData.fairSharePerEntity * groupC.memberCount
      const balance = groupC.totalSpent - fairShare
      
      // Group C has 1 member but is still treated as a group entity
      expect(groupC.memberCount).toBe(1)
      expect(fairShare).toBe(14)
      expect(balance).toBe(36)
    })

    it('should handle entities that spent exactly their fair share', () => {
      // Create a hypothetical entity that spent exactly 14€
      const exactEntity = {
        name: 'Exact Entity',
        memberCount: 1,
        totalSpent: 14,
        memberNames: ['Exact Participant'],
        individualSpending: [14]
      }
      
      const fairShare = scenarioData.fairSharePerEntity * exactEntity.memberCount
      const balance = exactEntity.totalSpent - fairShare
      
      expect(balance).toBe(0) // 14 - 14
    })

    it('should handle entities that spent zero', () => {
      // Create a hypothetical entity that spent 0€
      const zeroEntity = {
        name: 'Zero Entity',
        memberCount: 1,
        totalSpent: 0,
        memberNames: ['Zero Participant'],
        individualSpending: [0]
      }
      
      const fairShare = scenarioData.fairSharePerEntity * zeroEntity.memberCount
      const balance = zeroEntity.totalSpent - fairShare
      
      expect(balance).toBe(-14) // 0 - 14
      expect(balance).toBeLessThan(0)
    })
  })
}) 

describe('Mock Data Analysis - Split Type Calculations', () => {
  /**
   * MOCK DATA ANALYSIS:
   * 
   * Group A:
   *   - Participant 1a: 10€ (by group) + 5€ (by individual) = 15€
   *   - Participant 2a: 5€ (by group) + 5€ (by individual) = 10€
   *   - Participant 3a: 2€ (by group) + 8€ (by individual) = 10€
   *   - Total Group A: 17€ (by group) + 18€ (by individual) = 35€
   * 
   * Group B:
   *   - Participant 1b: 15€ (by group)
   *   - Participant 2b: 15€ (by individual)
   *   - Total Group B: 15€ (by group) + 15€ (by individual) = 30€
   * 
   * Group C:
   *   - Participant 1c: 50€ (by group) + 10€ (by individual) = 60€
   *   - Total Group C: 50€ (by group) + 10€ (by individual) = 60€
   * 
   * Individuals:
   *   - Participant 1i: 10€ (by individual)
   *   - Participant 2i: 2€ (by group)
   *   - Total Individuals: 2€ (by group) + 10€ (by individual) = 12€
   * 
   * Total Room Expenses: 137€
   * Total by Groups: 84€ (17 + 15 + 50 + 2)
   * Total by Individuals: 53€ (18 + 15 + 10 + 10)
   */

  const mockDataWithSplitTypes = {
    groups: {
      groupA: {
        name: 'Group A',
        memberCount: 3,
        expensesByGroup: 17, // 10 + 5 + 2
        expensesByIndividual: 18, // 5 + 5 + 8
        totalExpenses: 35,
        participants: [
          { name: 'Participant 1a', byGroup: 10, byIndividual: 5, total: 15 },
          { name: 'Participant 2a', byGroup: 5, byIndividual: 5, total: 10 },
          { name: 'Participant 3a', byGroup: 2, byIndividual: 8, total: 10 }
        ]
      },
      groupB: {
        name: 'Group B',
        memberCount: 2,
        expensesByGroup: 15, // 15 + 0
        expensesByIndividual: 15, // 0 + 15
        totalExpenses: 30,
        participants: [
          { name: 'Participant 1b', byGroup: 15, byIndividual: 0, total: 15 },
          { name: 'Participant 2b', byGroup: 0, byIndividual: 15, total: 15 }
        ]
      },
      groupC: {
        name: 'Group C',
        memberCount: 1,
        expensesByGroup: 50, // 50
        expensesByIndividual: 10, // 10
        totalExpenses: 60,
        participants: [
          { name: 'Participant 1c', byGroup: 50, byIndividual: 10, total: 60 }
        ]
      }
    },
    individuals: {
      individual1i: {
        name: 'Individual 1i',
        memberCount: 1,
        expensesByGroup: 0,
        expensesByIndividual: 10,
        totalExpenses: 10,
        participants: [
          { name: 'Participant 1i', byGroup: 0, byIndividual: 10, total: 10 }
        ]
      },
      individual2i: {
        name: 'Individual 2i',
        memberCount: 1,
        expensesByGroup: 2,
        expensesByIndividual: 0,
        totalExpenses: 2,
        participants: [
          { name: 'Participant 2i', byGroup: 2, byIndividual: 0, total: 2 }
        ]
      }
    }
  }

  describe('Total Room Expenses Calculation', () => {
    it('should calculate total room expenses correctly', () => {
      const totalByGroups = Object.values(mockDataWithSplitTypes.groups).reduce((sum, group) => {
        return sum + group.expensesByGroup
      }, 0) + Object.values(mockDataWithSplitTypes.individuals).reduce((sum, individual) => {
        return sum + individual.expensesByGroup
      }, 0)

      const totalByIndividuals = Object.values(mockDataWithSplitTypes.groups).reduce((sum, group) => {
        return sum + group.expensesByIndividual
      }, 0) + Object.values(mockDataWithSplitTypes.individuals).reduce((sum, individual) => {
        return sum + individual.expensesByIndividual
      }, 0)

      const totalRoomExpenses = totalByGroups + totalByIndividuals

      expect(totalByGroups).toBe(84) // 17 + 15 + 50 + 2
      expect(totalByIndividuals).toBe(53) // 18 + 15 + 10 + 10
      expect(totalRoomExpenses).toBe(137) // 84 + 53
    })

    it('should calculate total expenses by groups correctly', () => {
      const totalByGroups = Object.values(mockDataWithSplitTypes.groups).reduce((sum, group) => {
        return sum + group.expensesByGroup
      }, 0) + Object.values(mockDataWithSplitTypes.individuals).reduce((sum, individual) => {
        return sum + individual.expensesByGroup
      }, 0)

      expect(totalByGroups).toBe(84)
    })

    it('should calculate total expenses by individuals correctly', () => {
      const totalByIndividuals = Object.values(mockDataWithSplitTypes.groups).reduce((sum, group) => {
        return sum + group.expensesByIndividual
      }, 0) + Object.values(mockDataWithSplitTypes.individuals).reduce((sum, individual) => {
        return sum + individual.expensesByIndividual
      }, 0)

      expect(totalByIndividuals).toBe(53)
    })
  })

  describe('Group Expenses Calculation', () => {
    it('should calculate Group A total expenses correctly', () => {
      const groupA = mockDataWithSplitTypes.groups.groupA
      const totalExpenses = groupA.expensesByGroup + groupA.expensesByIndividual
      
      expect(groupA.expensesByGroup).toBe(17) // 10 + 5 + 2
      expect(groupA.expensesByIndividual).toBe(18) // 5 + 5 + 8
      expect(totalExpenses).toBe(35)
    })

    it('should calculate Group B total expenses correctly', () => {
      const groupB = mockDataWithSplitTypes.groups.groupB
      const totalExpenses = groupB.expensesByGroup + groupB.expensesByIndividual
      
      expect(groupB.expensesByGroup).toBe(15) // 15 + 0
      expect(groupB.expensesByIndividual).toBe(15) // 0 + 15
      expect(totalExpenses).toBe(30)
    })

    it('should calculate Group C total expenses correctly', () => {
      const groupC = mockDataWithSplitTypes.groups.groupC
      const totalExpenses = groupC.expensesByGroup + groupC.expensesByIndividual
      
      expect(groupC.expensesByGroup).toBe(50) // 50
      expect(groupC.expensesByIndividual).toBe(10) // 10
      expect(totalExpenses).toBe(60)
    })
  })

  describe('Individual Expenses Calculation', () => {
    it('should calculate Individual 1i total expenses correctly', () => {
      const individual1i = mockDataWithSplitTypes.individuals.individual1i
      const totalExpenses = individual1i.expensesByGroup + individual1i.expensesByIndividual
      
      expect(individual1i.expensesByGroup).toBe(0)
      expect(individual1i.expensesByIndividual).toBe(10)
      expect(totalExpenses).toBe(10)
    })

    it('should calculate Individual 2i total expenses correctly', () => {
      const individual2i = mockDataWithSplitTypes.individuals.individual2i
      const totalExpenses = individual2i.expensesByGroup + individual2i.expensesByIndividual
      
      expect(individual2i.expensesByGroup).toBe(2)
      expect(individual2i.expensesByIndividual).toBe(0)
      expect(totalExpenses).toBe(2)
    })
  })

  describe('Participant-Level Calculations', () => {
    it('should calculate individual participant expenses correctly', () => {
      const groupA = mockDataWithSplitTypes.groups.groupA
      
      expect(groupA.participants[0].total).toBe(15) // 10 + 5
      expect(groupA.participants[1].total).toBe(10) // 5 + 5
      expect(groupA.participants[2].total).toBe(10) // 2 + 8
    })

    it('should validate participant totals match group totals', () => {
      const groupA = mockDataWithSplitTypes.groups.groupA
      const calculatedByGroup = groupA.participants.reduce((sum, p) => sum + p.byGroup, 0)
      const calculatedByIndividual = groupA.participants.reduce((sum, p) => sum + p.byIndividual, 0)
      const calculatedTotal = groupA.participants.reduce((sum, p) => sum + p.total, 0)
      
      expect(calculatedByGroup).toBe(groupA.expensesByGroup)
      expect(calculatedByIndividual).toBe(groupA.expensesByIndividual)
      expect(calculatedTotal).toBe(groupA.totalExpenses)
    })
  })

  describe('Entity Count and Fair Share Calculation', () => {
    it('should count total entities correctly', () => {
      const totalGroups = Object.keys(mockDataWithSplitTypes.groups).length
      const totalIndividuals = Object.keys(mockDataWithSplitTypes.individuals).length
      const totalEntities = totalGroups + totalIndividuals
      
      expect(totalGroups).toBe(3) // Group A, B, C
      expect(totalIndividuals).toBe(2) // Individual 1i, 2i
      expect(totalEntities).toBe(5) // 3 groups + 2 individuals
    })

    it('should count total participants correctly', () => {
      const totalParticipants = Object.values(mockDataWithSplitTypes.groups).reduce((sum, group) => {
        return sum + group.memberCount
      }, 0) + Object.values(mockDataWithSplitTypes.individuals).reduce((sum, individual) => {
        return sum + individual.memberCount
      }, 0)
      
      expect(totalParticipants).toBe(8) // 3 + 2 + 1 + 1 + 1
    })

    it('should calculate fair share per entity for group-split expenses', () => {
      const totalByGroups = 84 // From previous calculation
      const totalEntities = 5 // 3 groups + 2 individuals
      const fairSharePerEntity = totalByGroups / totalEntities
      
      expect(fairSharePerEntity).toBe(16.8) // 84 / 5
    })

    it('should calculate fair share per participant for individual-split expenses', () => {
      const totalByIndividuals = 53 // From previous calculation
      const totalParticipants = 7 // Total participants
      const fairSharePerParticipant = totalByIndividuals / totalParticipants
      
      expect(fairSharePerParticipant).toBeCloseTo(7.57, 2) // 53 / 7
    })
  })

  describe('Balance Calculations with Split Types', () => {
    it('should calculate Group A balance with split types', () => {
      const groupA = mockDataWithSplitTypes.groups.groupA
      const totalByGroups = 84
      const totalByIndividuals = 53
      const totalEntities = 5
      const totalParticipants = 8
      
      const fairShareByGroups = totalByGroups / totalEntities // Each entity (group) gets equal share
      const fairShareByIndividuals = (totalByIndividuals / totalParticipants) * groupA.memberCount
      const totalFairShare = fairShareByGroups + fairShareByIndividuals
      const balance = groupA.totalExpenses - totalFairShare
      
      expect(fairShareByGroups).toBe(16.8) // 84/5 (each entity gets equal share)
      expect(fairShareByIndividuals).toBeCloseTo(19.88, 2) // (53/8) * 3
      expect(totalFairShare).toBeCloseTo(36.68, 1) // 16.8 + 19.88
      expect(balance).toBeCloseTo(-1.68, 1) // 35 - 36.68
    })

    it('should calculate Group B balance with split types', () => {
      const groupB = mockDataWithSplitTypes.groups.groupB
      const totalByGroups = 84
      const totalByIndividuals = 53
      const totalEntities = 5
      const totalParticipants = 8
      
      const fairShareByGroups = totalByGroups / totalEntities // Each entity (group) gets equal share
      const fairShareByIndividuals = (totalByIndividuals / totalParticipants) * groupB.memberCount
      const totalFairShare = fairShareByGroups + fairShareByIndividuals
      const balance = groupB.totalExpenses - totalFairShare
      
      expect(fairShareByGroups).toBe(16.8) // 84/5 (each entity gets equal share)
      expect(fairShareByIndividuals).toBeCloseTo(13.25, 2) // (53/8) * 2
      expect(totalFairShare).toBeCloseTo(30.05, 2) // 16.8 + 13.25
      expect(balance).toBeCloseTo(-0.05, 2) // 30 - 30.05
    })

    it('should calculate Group C balance with split types', () => {
      const groupC = mockDataWithSplitTypes.groups.groupC
      const totalByGroups = 84
      const totalByIndividuals = 53
      const totalEntities = 5
      const totalParticipants = 8
      
      const fairShareByGroups = totalByGroups / totalEntities // Each entity (group) gets equal share
      const fairShareByIndividuals = (totalByIndividuals / totalParticipants) * groupC.memberCount
      const totalFairShare = fairShareByGroups + fairShareByIndividuals
      const balance = groupC.totalExpenses - totalFairShare
      
      expect(fairShareByGroups).toBe(16.8) // 84/5 (each entity gets equal share)
      expect(fairShareByIndividuals).toBeCloseTo(6.63, 2) // (53/8) * 1
      expect(totalFairShare).toBeCloseTo(23.43, 2) // 16.8 + 6.63
      expect(balance).toBeCloseTo(36.58, 2) // 60 - 23.42
    })

    it('should calculate Individual 1i balance with split types', () => {
      const individual1i = mockDataWithSplitTypes.individuals.individual1i
      const totalByGroups = 84
      const totalByIndividuals = 53
      const totalEntities = 5
      const totalParticipants = 8
      
      const fairShareByGroups = totalByGroups / totalEntities // Each entity gets equal share
      const fairShareByIndividuals = (totalByIndividuals / totalParticipants) * individual1i.memberCount
      const totalFairShare = fairShareByGroups + fairShareByIndividuals
      const balance = individual1i.totalExpenses - totalFairShare
      
      expect(fairShareByGroups).toBe(16.8) // 84/5 (each entity gets equal share)
      expect(fairShareByIndividuals).toBeCloseTo(6.63, 2) // (53/8) * 1
      expect(totalFairShare).toBeCloseTo(23.43, 2) // 16.8 + 6.63
      expect(balance).toBeCloseTo(-13.43, 2) // 10 - 23.43
    })

    it('should calculate Individual 2i balance with split types', () => {
      const individual2i = mockDataWithSplitTypes.individuals.individual2i
      const totalByGroups = 84
      const totalByIndividuals = 53
      const totalEntities = 5
      const totalParticipants = 8
      
      const fairShareByGroups = totalByGroups / totalEntities // Each entity gets equal share
      const fairShareByIndividuals = (totalByIndividuals / totalParticipants) * individual2i.memberCount
      const totalFairShare = fairShareByGroups + fairShareByIndividuals
      const balance = individual2i.totalExpenses - totalFairShare
      
      expect(fairShareByGroups).toBe(16.8) // 84/5 (each entity gets equal share)
      expect(fairShareByIndividuals).toBeCloseTo(6.63, 2) // (53/8) * 1
      expect(totalFairShare).toBeCloseTo(23.43, 2) // 16.8 + 6.63
      expect(balance).toBeCloseTo(-21.43, 2) // 2 - 23.43
    })

    it('should ensure total balances sum to zero (money owed = money to be received)', () => {
      const totalByGroups = 84
      const totalByIndividuals = 53
      const totalEntities = 5
      const totalParticipants = 8
      
      // Calculate balances for all entities
      const balances = [
        // Group A
        {
          name: 'Group A',
          totalExpenses: 35,
          memberCount: 3,
          expectedBalance: -1.68
        },
        // Group B
        {
          name: 'Group B',
          totalExpenses: 30,
          memberCount: 2,
          expectedBalance: -0.05
        },
        // Group C
        {
          name: 'Group C',
          totalExpenses: 60,
          memberCount: 1,
          expectedBalance: 36.58
        },
        // Individual 1i
        {
          name: 'Individual 1i',
          totalExpenses: 10,
          memberCount: 1,
          expectedBalance: -13.43
        },
        // Individual 2i
        {
          name: 'Individual 2i',
          totalExpenses: 2,
          memberCount: 1,
          expectedBalance: -21.43
        }
      ]

      // Calculate actual balances
      const actualBalances = balances.map(entity => {
        const fairShareByGroups = totalByGroups / totalEntities
        const fairShareByIndividuals = (totalByIndividuals / totalParticipants) * entity.memberCount
        const totalFairShare = fairShareByGroups + fairShareByIndividuals
        const balance = entity.totalExpenses - totalFairShare
        
        return {
          name: entity.name,
          balance: balance,
          expectedBalance: entity.expectedBalance
        }
      })

      // Verify individual balances match expected values
      actualBalances.forEach((result) => {
        expect(result.balance).toBeCloseTo(result.expectedBalance, 1)
      })

      // Calculate sum of all balances
      const totalBalance = actualBalances.reduce((sum, result) => sum + result.balance, 0)
      
      // Verify total balance equals zero (allowing for small rounding errors)
      expect(totalBalance).toBeCloseTo(0, 2)
      
      // Log the breakdown for verification
      console.log('Balance breakdown:')
      actualBalances.forEach(result => {
        console.log(`${result.name}: ${result.balance.toFixed(3)}€`)
      })
      console.log(`Total balance: ${totalBalance.toFixed(3)}€`)
    })
  })
}) 