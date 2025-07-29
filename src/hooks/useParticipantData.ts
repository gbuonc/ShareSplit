import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// Debug function to check available functions
async function debugAvailableFunctions() {
  try {
    console.log('🔍 [DEBUG] Checking available functions...')
    
    // Test each function to see if it exists
    const functions = [
      'get_participant_data',
      'get_entity_expenses', 
      'get_group_balance',
      'validate_participant'
    ]
    
    for (const funcName of functions) {
      try {
        const { error } = await supabase.rpc(funcName, { token_input: '00000000-0000-0000-0000-000000000000' })
        console.log(`✅ [DEBUG] Function ${funcName} exists (error expected for invalid token):`, error?.message || 'No error')
      } catch (err) {
        console.log(`❌ [DEBUG] Function ${funcName} error:`, err)
      }
    }
  } catch (err) {
    console.error('💥 [DEBUG] Error checking functions:', err)
  }
}

// Call debug function on module load
debugAvailableFunctions()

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
      if (!token) {
        throw new Error('Token is required')
      }

      // Start a transaction to validate and mark token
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

      // If token is already used, return early
      if (participantDetails.token_used) {
        return {
          participant_id: participantDetails.id,
          participant_name: participantDetails.name,
          room_id: participantDetails.room_id,
          room_name: '', // Will be filled in if needed
          group_name: null,
          token_used: true
        }
      }

      // Get room name and group name in parallel
      const [roomResult, groupResult] = await Promise.all([
        supabase
          .from('rooms')
          .select('name')
          .eq('id', participantDetails.room_id)
          .single(),
        participantDetails.group_id
          ? supabase
              .from('groups')
              .select('name')
              .eq('id', participantDetails.group_id)
              .single()
          : Promise.resolve({ data: null, error: null })
      ])

      if (roomResult.error) throw roomResult.error

      return {
        participant_id: participantDetails.id,
        participant_name: participantDetails.name,
        room_id: participantDetails.room_id,
        room_name: roomResult.data.name,
        group_name: groupResult?.data?.name || null,
        token_used: false
      }
    },
    staleTime: 0, // Always fetch fresh data
    gcTime: 0, // Don't cache at all
    retry: false, // Don't retry on error
    refetchOnMount: true, // Always refetch when component mounts
    refetchOnWindowFocus: true, // Always refetch when window gains focus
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
    staleTime: 1000 * 15, // 15 seconds - shorter for mobile to handle connectivity issues
    gcTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: true, // Critical for mobile - refetch when app comes to foreground
    refetchOnMount: true, // Refetch on component mount
    refetchOnReconnect: true, // Refetch on network reconnect
    refetchIntervalInBackground: false, // Don't refetch in background to save battery
    // Removed polling - using WebSocket real-time sync instead
    notifyOnChangeProps: ['data', 'error'], // Only re-render when data or error changes
  })
}

export function useGroupBalanceData(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['group-balance-data', accessToken],
    queryFn: async (): Promise<GroupBalanceData[]> => {
      if (!accessToken) {
        throw new Error('Access token is required')
      }

      console.log('🔍 [DEBUG] Calling get_group_balance with token:', accessToken.substring(0, 8) + '...')
      
      try {
        const { data, error } = await supabase.rpc('get_group_balance', {
          token_input: accessToken
        })

        console.log('🔍 [DEBUG] get_group_balance response:', { 
          hasData: !!data, 
          dataLength: data?.length, 
          error: error?.message || null 
        })

        if (error) {
          console.error('❌ [DEBUG] get_group_balance error:', error)
          throw error
        }
        
        console.log('✅ [DEBUG] get_group_balance success, returning:', data)
        return data || []
      } catch (err) {
        console.error('💥 [DEBUG] get_group_balance exception:', err)
        throw err
      }
    },
    enabled: !!accessToken,
    staleTime: 1000 * 30, // 30 seconds
  })
}

export function useEntityExpensesWithSplitTypes(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['entityExpensesWithSplitTypes', accessToken],
    queryFn: async () => {
      if (!accessToken) throw new Error('No access token')

      console.log('🔍 [DEBUG] Calling get_entity_expenses with token:', accessToken.substring(0, 8) + '...')
      
      try {
        const { data, error } = await supabase.rpc('get_entity_expenses', {
          token_input: accessToken,
        })

        console.log('🔍 [DEBUG] get_entity_expenses response:', { 
          hasData: !!data, 
          dataLength: data?.length, 
          error: error?.message || null 
        })

        if (error) {
          console.error('❌ [DEBUG] get_entity_expenses error:', error)
          throw error
        }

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

        console.log('✅ [DEBUG] get_entity_expenses success, returning:', result)
        return result
      } catch (err) {
        console.error('💥 [DEBUG] get_entity_expenses exception:', err)
        throw err
      }
    },
    enabled: !!accessToken,
    staleTime: 1000 * 30, // 30 seconds (longer since we have real-time updates)
    refetchOnWindowFocus: true, // Refetch when user switches back to tab
    refetchOnMount: true, // Refetch on component mount
    refetchOnReconnect: true, // Refetch on reconnect
    // Removed polling - using WebSocket real-time sync instead
    notifyOnChangeProps: ['data', 'error'], // Only re-render when data or error changes
  })
}

// NEW UNIFIED HOOK - Add this at the end of the file
export interface UnifiedParticipantData {
  participant_id: number
  participant_name: string
  room_id: number
  room_name: string
  participant_group_id: number | null
  group_name: string | null
  total_expenses: number
  total_entities: number
  total_participants: number
  expenses_by_groups: number
  expenses_by_participants: number
  fair_share_by_groups: number
  fair_share_by_participants: number
  entities: Array<{
    entity_id: string
    entity_name: string
    entity_type: 'group' | 'individual'
    spent_by_groups: number
    spent_by_participants: number
    total_spent_by_groups: number
    total_spent_by_participants: number
    member_names: string[]
    member_count: number
  }>
}

export function useUnifiedParticipantData(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['unified-participant-data', accessToken],
    queryFn: async (): Promise<UnifiedParticipantData | null> => {
      if (!accessToken) {
        throw new Error('Access token is required')
      }

      console.log('🔍 [DEBUG] Calling get_participant_data with token:', accessToken.substring(0, 8) + '...')
      
      try {
        const { data, error } = await supabase.rpc('get_participant_data', {
          token_input: accessToken
        })

        console.log('🔍 [DEBUG] get_participant_data response:', { 
          hasData: !!data, 
          dataLength: data?.length, 
          error: error?.message || null 
        })

        if (error) {
          console.error('❌ [DEBUG] get_participant_data error:', error)
          throw error
        }
        
        console.log('✅ [DEBUG] get_participant_data success, returning:', data && data.length > 0 ? data[0] : null)
        return data && data.length > 0 ? data[0] : null
      } catch (err) {
        console.error('💥 [DEBUG] get_participant_data exception:', err)
        throw err
      }
    },
    enabled: !!accessToken,
    staleTime: 1000 * 15, // 15 seconds
    gcTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchOnReconnect: true,
    refetchIntervalInBackground: false,
    notifyOnChangeProps: ['data', 'error'],
  })
} 