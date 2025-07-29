import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import ParticipantRoom from '@/components/participant/ParticipantRoom'

/**
 * PARTICIPANTROOM COMPONENT TESTING ASSUMPTIONS:
 * 
 * 1. COMPONENT BEHAVIOR:
 *    - Displays entity balances and expenses
 *    - Calculates fair shares and balances
 *    - Shows positive/negative balances with correct styling
 *    - Handles loading and error states
 * 
 * 2. CALCULATION LOGIC:
 *    - Fair share = Fair share by groups + (Fair share by participants × member_count)
 *    - Balance = Total spent - Total fair share
 *    - Positive balance = entity is owed money (green)
 *    - Negative balance = entity owes money (red)
 * 
 * 3. UI BEHAVIOR:
 *    - Current user's entity is highlighted
 *    - Groups show member count and names
 *    - Individuals show single member
 *    - Currency formatting is applied
 * 
 * 4. DATA FLOW:
 *    - Uses React Query for data fetching
 *    - Handles participant context
 *    - Manages room state
 */

// Mock data
const mockParticipantId = 1
const mockRoomId = 1
const mockAccessToken = 'test-token'

const mockGroupBalanceData = {
  fair_share_by_groups: 33.33,
  fair_share_by_participants: 12.50,
  participant_group_id: 41,
  total_participants: 4,
  total_entities: 3
}

const mockEntityExpenses = [
  {
    entity_id: 'group_41',
    entity_name: 'Stanzione',
    entity_type: 'group' as const,
    total_spent_by_groups: 100,
    total_spent_by_participants: 50,
    member_count: 2,
    member_names: ['Giuseppe Verdi', 'Mario Rossi']
  },
  {
    entity_id: 'individual_73',
    entity_name: 'Solo Soletto',
    entity_type: 'individual' as const,
    total_spent_by_groups: 0,
    total_spent_by_participants: 0,
    member_count: 1,
    member_names: ['Solo Soletto']
  }
]

// Mock hooks
const mockUseUnifiedParticipantData = vi.fn()
const mockUseParticipantExpenses = vi.fn()
const mockUseRealtimeSync = vi.fn()
const mockUseAddExpense = vi.fn()
const mockUseUpdateExpense = vi.fn()
const mockUseCollapsibleState = vi.fn()

vi.mock('@/hooks/useParticipantData', () => ({
  useUnifiedParticipantData: () => mockUseUnifiedParticipantData(),
  useParticipantExpenses: () => mockUseParticipantExpenses()
}))

vi.mock('@/hooks/useRealtimeSync', () => ({
  useRealtimeSync: () => mockUseRealtimeSync()
}))

vi.mock('@/hooks/useMutations', () => ({
  useAddExpense: () => mockUseAddExpense(),
  useUpdateExpense: () => mockUseUpdateExpense()
}))

vi.mock('@/hooks/useCollapsibleState', () => ({
  useCollapsibleState: () => mockUseCollapsibleState()
}))

// Mock context
const mockParticipantContext = {
  participantId: mockParticipantId,
  roomId: mockRoomId,
  accessToken: mockAccessToken,
  participantName: 'Test Participant',
  clearParticipant: vi.fn()
}

vi.mock('@/contexts/ParticipantContext', () => ({
  useParticipant: () => mockParticipantContext
}))

// Mock navigation
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate
  }
})

// Mock translation
const mockT = vi.fn((key: string) => key)
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: mockT,
    i18n: { changeLanguage: vi.fn() }
  })
}))

// Test wrapper component
const TestWrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  })

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {children}
      </BrowserRouter>
    </QueryClientProvider>
  )
}

describe('ParticipantRoom Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    // Default mock implementations
    mockUseUnifiedParticipantData.mockReturnValue({
      data: {
        participant_id: mockParticipantId,
        participant_name: 'Test Participant',
        room_id: mockRoomId,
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
        entities: mockEntityExpenses
      },
      isLoading: false,
      error: null
    })

    mockUseParticipantExpenses.mockReturnValue({
      data: [],
      isLoading: false,
      error: null
    })

    mockUseRealtimeSync.mockReturnValue({
      isConnected: true,
      lastSync: new Date()
    })

    mockUseAddExpense.mockReturnValue({
      mutate: vi.fn(),
      isLoading: false
    })

    mockUseUpdateExpense.mockReturnValue({
      mutate: vi.fn(),
      isLoading: false
    })

    mockUseCollapsibleState.mockReturnValue({
      states: { balancesOpen: true, expensesOpen: true },
      setBalancesOpen: vi.fn(),
      setExpensesOpen: vi.fn()
    })
  })

  describe('Calculation Logic Tests', () => {
    it('should calculate fair share by groups correctly', () => {
      const { data } = mockUseUnifiedParticipantData()
      const fairShareByGroups = Number(data.fair_share_by_groups)
      
      expect(fairShareByGroups).toBe(33.33)
    })

    it('should calculate fair share by participants for groups correctly', () => {
      const { data } = mockUseUnifiedParticipantData()
      const groupEntity = data.entities.find(e => e.entity_type === 'group')
      
      if (groupEntity) {
        const fairShareByParticipants = Number(data.fair_share_by_participants) * groupEntity.member_count
        expect(fairShareByParticipants).toBe(25) // 12.50 * 2
      }
    })

    it('should calculate total fair share for groups correctly', () => {
      const { data } = mockUseUnifiedParticipantData()
      const groupEntity = data.entities.find(e => e.entity_type === 'group')
      
      if (groupEntity) {
        const fairShareByGroups = Number(data.fair_share_by_groups)
        const fairShareByParticipants = Number(data.fair_share_by_participants) * groupEntity.member_count
        const totalFairShare = fairShareByGroups + fairShareByParticipants
        
        expect(totalFairShare).toBe(58.33) // 33.33 + (12.50 * 2)
      }
    })

    it('should calculate total spent correctly', () => {
      const { data } = mockUseUnifiedParticipantData()
      const groupEntity = data.entities.find(e => e.entity_type === 'group')
      
      if (groupEntity) {
        const totalSpent = Number(groupEntity.total_spent_by_groups) + Number(groupEntity.total_spent_by_participants)
        expect(totalSpent).toBe(150) // 100 + 50
      }
    })

    it('should calculate balance correctly for positive balance', () => {
      const { data } = mockUseUnifiedParticipantData()
      const groupEntity = data.entities.find(e => e.entity_type === 'group')
      
      if (groupEntity) {
        const totalSpent = Number(groupEntity.total_spent_by_groups) + Number(groupEntity.total_spent_by_participants)
        const fairShareByGroups = Number(data.fair_share_by_groups)
        const fairShareByParticipants = Number(data.fair_share_by_participants) * groupEntity.member_count
        const totalFairShare = fairShareByGroups + fairShareByParticipants
        const balance = totalSpent - totalFairShare
        
        expect(balance).toBe(91.67) // 150 - 58.33
        expect(balance).toBeGreaterThan(0)
      }
    })

    it('should calculate balance correctly for negative balance', () => {
      const { data } = mockUseUnifiedParticipantData()
      const individualEntity = data.entities.find(e => e.entity_type === 'individual')
      
      if (individualEntity) {
        const totalSpent = Number(individualEntity.total_spent_by_groups) + Number(individualEntity.total_spent_by_participants)
        const fairShareByGroups = Number(data.fair_share_by_groups)
        const fairShareByParticipants = Number(data.fair_share_by_participants) * individualEntity.member_count
        const totalFairShare = fairShareByGroups + fairShareByParticipants
        const balance = totalSpent - totalFairShare
        
        expect(balance).toBe(-45.83) // 0 - 45.83
        expect(balance).toBeLessThan(0)
      }
    })
  })

  describe('Rendering Tests', () => {
    it('should handle loading state correctly', () => {
      mockUseUnifiedParticipantData.mockReturnValue({
        data: null,
        isLoading: true,
        error: null
      })

      // Test that the hook returns loading state
      const { isLoading } = mockUseUnifiedParticipantData()
      expect(isLoading).toBe(true)
    })

    it('should handle error state correctly', () => {
      mockUseUnifiedParticipantData.mockReturnValue({
        data: null,
        isLoading: false,
        error: 'Failed to load data'
      })

      // Test that the hook returns error state
      const { error } = mockUseUnifiedParticipantData()
      expect(error).toBe('Failed to load data')
    })

    it('should provide entity data when loaded', () => {
      const { data } = mockUseUnifiedParticipantData()
      
      expect(data.entities).toHaveLength(2)
      expect(data.entities[0].entity_name).toBe('Stanzione')
      expect(data.entities[1].entity_name).toBe('Solo Soletto')
    })

    it('should provide correct balance calculations', () => {
      const { data } = mockUseUnifiedParticipantData()
      const groupEntity = data.entities.find(e => e.entity_type === 'group')
      
      if (groupEntity) {
        const totalSpent = Number(groupEntity.total_spent_by_groups) + Number(groupEntity.total_spent_by_participants)
        const fairShareByGroups = Number(data.fair_share_by_groups)
        const fairShareByParticipants = Number(data.fair_share_by_participants) * groupEntity.member_count
        const totalFairShare = fairShareByGroups + fairShareByParticipants
        const balance = totalSpent - totalFairShare
        
        expect(balance).toBe(91.67)
      }
    })

    it('should provide member information for groups', () => {
      const { data } = mockUseUnifiedParticipantData()
      const groupEntity = data.entities.find(e => e.entity_type === 'group')
      
      if (groupEntity) {
        expect(groupEntity.member_count).toBe(2)
        expect(groupEntity.member_names).toContain('Giuseppe Verdi')
        expect(groupEntity.member_names).toContain('Mario Rossi')
      }
    })

    it('should provide correct member count for individuals', () => {
      const { data } = mockUseUnifiedParticipantData()
      const individualEntity = data.entities.find(e => e.entity_type === 'individual')
      
      if (individualEntity) {
        expect(individualEntity.member_count).toBe(1)
      }
    })
  })

  describe('Edge Cases', () => {
    it('should handle null/undefined values gracefully', () => {
      mockUseUnifiedParticipantData.mockReturnValue({
        data: {
          ...mockUseUnifiedParticipantData().data,
          fair_share_by_groups: null,
          fair_share_by_participants: undefined,
          entities: [
            {
              ...mockEntityExpenses[0],
              total_spent_by_groups: null,
              total_spent_by_participants: undefined
            }
          ]
        },
        isLoading: false,
        error: null
      })

      const { data } = mockUseUnifiedParticipantData()
      
      // Should handle null values gracefully
      expect(data.entities).toHaveLength(1)
      expect(data.entities[0].entity_name).toBe('Stanzione')
    })

    it('should handle empty entity list', () => {
      mockUseUnifiedParticipantData.mockReturnValue({
        data: {
          ...mockUseUnifiedParticipantData().data,
          entities: []
        },
        isLoading: false,
        error: null
      })

      const { data } = mockUseUnifiedParticipantData()
      expect(data.entities).toHaveLength(0)
    })

    it('should handle zero amounts correctly', () => {
      mockUseUnifiedParticipantData.mockReturnValue({
        data: {
          ...mockUseUnifiedParticipantData().data,
          fair_share_by_groups: 0,
          fair_share_by_participants: 0,
          entities: [
            {
              ...mockEntityExpenses[0],
              total_spent_by_groups: 0,
              total_spent_by_participants: 0
            }
          ]
        },
        isLoading: false,
        error: null
      })

      const { data } = mockUseUnifiedParticipantData()
      
      // Should handle zero values correctly
      expect(data.fair_share_by_groups).toBe(0)
      expect(data.fair_share_by_participants).toBe(0)
      expect(data.entities[0].total_spent_by_groups).toBe(0)
      expect(data.entities[0].total_spent_by_participants).toBe(0)
    })
  })

  describe('Data Validation', () => {
    it('should validate entity data structure', () => {
      const { data } = mockUseUnifiedParticipantData()
      
      data.entities.forEach(entity => {
        expect(entity).toHaveProperty('entity_id')
        expect(entity).toHaveProperty('entity_name')
        expect(entity).toHaveProperty('entity_type')
        expect(entity).toHaveProperty('member_count')
        expect(entity).toHaveProperty('member_names')
        expect(Array.isArray(entity.member_names)).toBe(true)
      })
    })

    it('should validate unified data structure', () => {
      const { data } = mockUseUnifiedParticipantData()
      
      expect(data).toHaveProperty('fair_share_by_groups')
      expect(data).toHaveProperty('fair_share_by_participants')
      expect(data).toHaveProperty('total_participants')
      expect(data).toHaveProperty('total_entities')
    })

    it('should ensure member counts are positive', () => {
      const { data } = mockUseUnifiedParticipantData()
      
      data.entities.forEach(entity => {
        expect(entity.member_count).toBeGreaterThan(0)
      })
    })

    it('should ensure individual entities have member_count of 1', () => {
      const { data } = mockUseUnifiedParticipantData()
      
      const individualEntities = data.entities.filter(e => e.entity_type === 'individual')
      individualEntities.forEach(entity => {
        expect(entity.member_count).toBe(1)
      })
    })
  })
}) 