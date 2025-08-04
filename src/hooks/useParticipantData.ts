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

      // No longer check if token is used - allow multiple uses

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
        token_used: false // Always return false since we allow multiple uses
      }
    },
    staleTime: 0, // Always fetch fresh data
    gcTime: 0, // Don't cache at all
    retry: false, // Don't retry on error
    refetchOnMount: true, // Always refetch when component mounts
    refetchOnWindowFocus: true, // Always refetch when window gains focus
  })
}

// ENHANCED VALIDATION HOOK - Supports both access tokens and invitation codes
export function useValidateTokenEnhanced(token: string | undefined) {
  return useQuery({
    queryKey: ['validate-token-enhanced', token],
    queryFn: async (): Promise<TokenValidationData> => {
      if (!token) {
        throw new Error('Token is required')
      }

      // Check if token looks like a UUID (access token) or 6-char code (invitation code)
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)
      
      let participantDetails: any
      let participantError: any

      if (isUuid) {
        // Try access_token first (UUID format)
        const result = await supabase
          .from('participants')
          .select('id, name, room_id, token_used, group_id')
          .eq('access_token', token)
          .single()
        participantDetails = result.data
        participantError = result.error
      } else {
        // Try invitation_code (non-UUID format)
        const result = await supabase
          .from('participants')
          .select('id, name, room_id, token_used, group_id')
          .eq('invitation_code', token.toUpperCase())
          .single()
        participantDetails = result.data
        participantError = result.error
      }

      if (participantError) {
        if (participantError.code === 'PGRST116') {
          throw new Error('Invalid or expired access link')
        }
        throw participantError
      }

      // No longer check if token is used - allow multiple uses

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
        token_used: false // Always return false since we allow multiple uses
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

export function useParticipantData(accessToken: string | undefined) {
  return useQuery({
    queryKey: ['unified-participant-data', accessToken],
    queryFn: async (): Promise<UnifiedParticipantData | null> => {
      if (!accessToken) {
        throw new Error('Access token is required')
      }
      
      try {
        const { data, error } = await supabase.rpc('get_participant_data', {
          token_input: accessToken
        })

        if (error) {
          console.error('❌ [DEBUG] get_participant_data error:', error)
          throw error
        }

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