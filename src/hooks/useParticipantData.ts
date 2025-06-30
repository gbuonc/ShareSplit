import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

interface Room {
  id: number
  name: string
}

interface Expense {
  id: number
  description: string
  amount: number
  created_at: string
  paid_by_participant_id: number
  participants: { name: string }
}

interface GroupBalanceData {
  room_id: number
  room_name: string
  participant_id: number
  participant_name: string
  participant_group_id: number | null
  group_name: string | null
  total_room_expenses: number
  total_entities: number
  fair_share_per_entity: number
}

interface EntityExpense {
  entity_id: string
  entity_name: string
  entity_type: 'group' | 'individual'
  total_spent: number
  member_names: string[]
}

export function useParticipantRoom(roomId: number | undefined) {
  return useQuery({
    queryKey: ['participant-room', roomId],
    queryFn: async (): Promise<Room> => {
      if (!roomId) {
        throw new Error('Room ID is required')
      }

      const { data: roomData, error: roomError } = await supabase
        .from('rooms')
        .select('id, name')
        .eq('id', roomId)
        .single()

      if (roomError) throw roomError
      return roomData
    },
    enabled: !!roomId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}

export function useParticipantExpenses(roomId: number | undefined) {
  return useQuery({
    queryKey: ['participant-expenses', roomId],
    queryFn: async (): Promise<Expense[]> => {
      if (!roomId) {
        throw new Error('Room ID is required')
      }

      const { data, error } = await supabase
        .from('expenses')
        .select(`
          *,
          participants(name)
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data || []
    },
    enabled: !!roomId,
    staleTime: 1000 * 30, // 30 seconds
  })
}

export function useGroupBalanceData(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['group-balance', accessToken],
    queryFn: async (): Promise<GroupBalanceData | null> => {
      if (!accessToken) {
        throw new Error('Access token is required')
      }

      const { data, error } = await supabase.rpc('get_group_balance_data_with_token', {
        token_input: accessToken
      })

      if (error) throw error
      return data && data.length > 0 ? data[0] : null
    },
    enabled: !!accessToken,
    staleTime: 1000 * 30, // 30 seconds
  })
}

export function useEntityExpenses(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['entity-expenses', accessToken],
    queryFn: async (): Promise<EntityExpense[]> => {
      if (!accessToken) {
        throw new Error('Access token is required')
      }

      const { data, error } = await supabase.rpc('get_entity_expenses_with_token', {
        token_input: accessToken
      })

      if (error) throw error
      return data || []
    },
    enabled: !!accessToken,
    staleTime: 1000 * 30, // 30 seconds
  })
} 