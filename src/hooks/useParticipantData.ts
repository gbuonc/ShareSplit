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
  split_type?: string
  participants: { name: string }
}

export interface GroupBalanceData {
  room_id: number
  room_name: string
  participant_id: number
  participant_name: string
  participant_group_id: number | null
  group_name: string | null
  total_expenses: number
  total_entities: number
  total_participants: number
  expenses_by_groups: number
  expenses_by_participants: number
  fair_share_by_groups: number
  fair_share_by_participants: number
}

interface EntityExpense {
  entity_id: string
  entity_name: string
  entity_type: 'group' | 'individual'
  total_spent: number
  member_names: string[]
}

export interface EntityExpenseWithSplitTypes {
  entity_id: string
  entity_name: string
  entity_type: 'group' | 'individual'
  spent_by_groups: number
  spent_by_participants: number
  total_spent_by_groups: number
  total_spent_by_participants: number
  member_names: string[]
  member_count: number
}

interface TokenValidationData {
  participant_id: number
  participant_name: string
  room_id: number
  room_name: string
  group_name: string | null
  token_used: boolean
}

export function useValidateToken(token: string | undefined) {
  return useQuery({
    queryKey: ['validate-token', token],
    queryFn: async (): Promise<TokenValidationData> => {
      console.log('[useValidateToken] queryFn called', { token });
      if (!token) {
        throw new Error('Token is required')
      }

      // Get participant details directly (no RPC needed)
      const { data: participantDetails, error: participantError } = await supabase
        .from('participants')
        .select('id, name, room_id, token_used, group_id')
        .eq('access_token', token)
        .single()

      if (participantError) {
        if (participantError.code === 'PGRST116') {
          throw new Error('Invalid or expired access link')
        }
        throw participantError
      }

      // Get room name
      const { data: roomData, error: roomError } = await supabase
        .from('rooms')
        .select('name')
        .eq('id', participantDetails.room_id)
        .single()

      if (roomError) throw roomError

      // Get group name if participant is in a group
      let groupName = null
      if (participantDetails.group_id) {
        const { data: groupData, error: groupError } = await supabase
          .from('groups')
          .select('name')
          .eq('id', participantDetails.group_id)
          .single()
        
        if (!groupError && groupData) {
          groupName = groupData.name
        }
      }

      return {
        participant_id: participantDetails.id,
        participant_name: participantDetails.name,
        room_id: participantDetails.room_id,
        room_name: roomData.name,
        group_name: groupName,
        token_used: participantDetails.token_used
      }
    },
    enabled: !!token,
    staleTime: 0, // Don't cache this since token status can change
    retry: false
  })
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
      console.log('🔄 Refetching participant expenses for room:', roomId)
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
      console.log('✅ Fetched', data?.length || 0, 'expenses')
      return data || []
    },
    enabled: !!roomId,
    staleTime: 1000 * 15, // 10 seconds
    refetchOnWindowFocus: true, // Refetch when user switches back to tab
    refetchOnMount: true, // Refetch on component mount
    refetchOnReconnect: true, // Refetch on reconnect
    refetchInterval: 5000, // Poll every 5 seconds for cross-participant sync
    refetchIntervalInBackground: false, // Continue polling when tab is not focused
    notifyOnChangeProps: ['data', 'error'], // Only re-render when data or error changes
  })
}

export function useGroupBalanceData(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['group-balance', accessToken],
    queryFn: async (): Promise<GroupBalanceData | null> => {
      console.log('🔄 Refetching group balance data')
      if (!accessToken) {
        throw new Error('Access token is required')
      }

      const { data, error } = await supabase.rpc('get_group_balance_data_with_token', {
        token_input: accessToken
      })

      if (error) throw error
      console.log('✅ Fetched group balance data:', data?.length ? 'found' : 'not found')
      return data && data.length > 0 ? data[0] : null
    },
    enabled: !!accessToken,
    staleTime: 1000 * 15, // 15 seconds
    refetchOnWindowFocus: true, // Refetch when user switches back to tab
    refetchOnMount: true, // Refetch on component mount
    refetchOnReconnect: true, // Refetch on reconnect
    refetchInterval: 5000, // Poll every 5 seconds for balance updates
    refetchIntervalInBackground: false, // Continue polling when tab is not focused
    notifyOnChangeProps: ['data', 'error'], // Only re-render when data or error changes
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

export function useEntityExpensesWithSplitTypes(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['entityExpensesWithSplitTypes', accessToken],
    queryFn: async () => {
      console.log('🔄 Refetching entity expenses with split types')
      if (!accessToken) throw new Error('No access token')

      const { data, error } = await supabase.rpc('get_entity_expenses_with_split_types', {
        token_input: accessToken,
      })

      if (error) throw error

      const result = data?.map((item: {
        entity_id: string;
        entity_name: string;
        entity_type: 'group' | 'individual';
        total_spent_by_groups: number;
        total_spent_by_participants: number;
        member_names: string[];
        member_count: number;
      }) => ({
        entity_id: item.entity_id,
        entity_name: item.entity_name,
        entity_type: item.entity_type,
        spent_by_groups: item.total_spent_by_groups || 0,
        spent_by_participants: item.total_spent_by_participants || 0,
        total_spent_by_groups: item.total_spent_by_groups || 0,
        total_spent_by_participants: item.total_spent_by_participants || 0,
        member_names: item.member_names || [],
        member_count: item.member_count || 0,
      })) as EntityExpenseWithSplitTypes[] || []

      console.log('✅ Fetched', result?.length || 0, 'entity expenses')
      return result
    },
    enabled: !!accessToken,
    staleTime: 1000 * 15, // 15 seconds
    refetchOnWindowFocus: true, // Refetch when user switches back to tab
    refetchOnMount: true, // Refetch on component mount
    refetchOnReconnect: true, // Refetch on reconnect
    refetchInterval: 5000, // Poll every 5 seconds for entity expense updates
    refetchIntervalInBackground: false, // Continue polling when tab is not focused
    notifyOnChangeProps: ['data', 'error'], // Only re-render when data or error changes
  })
} 