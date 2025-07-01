import { useQuery, useMutation } from '@tanstack/react-query'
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

interface TokenValidationData {
  participant_id: number
  participant_name: string
  room_id: number
  room_name: string
  group_name: string | null
  token_used: boolean
}

interface SessionTransferData {
  transfer_token: string
  participant_id: number
  participant_name: string
  room_id: number
  room_name: string
  group_name: string | null
  access_token: string
  expires_at: string
}

export function useValidateToken(token: string | undefined) {
  return useQuery({
    queryKey: ['validate-token', token],
    queryFn: async (): Promise<TokenValidationData> => {
      if (!token) {
        throw new Error('Token is required')
      }

      const { data, error } = await supabase.rpc('validate_participant_token', {
        token_input: token
      })

      if (error) throw error
      if (!data || data.length === 0) {
        throw new Error('Invalid or expired access link')
      }

      const participantData = data[0]

      // Get additional participant info
      const { data: participantDetails, error: participantError } = await supabase
        .from('participants')
        .select('id, name, room_id, token_used, group_id')
        .eq('access_token', token)
        .single()

      if (participantError) throw participantError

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
        room_name: participantData.room_name,
        group_name: groupName,
        token_used: participantDetails.token_used
      }
    },
    enabled: !!token,
    staleTime: 0, // Don't cache this since token status can change
    retry: false
  })
}

export function useCreateSessionTransfer() {
  return useMutation({
    mutationFn: async (accessToken: string): Promise<SessionTransferData> => {
      // Create a session transfer token that expires in 10 minutes
      const transferToken = crypto.randomUUID()
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString() // 10 minutes

      // Get participant data for the session transfer
      const { data: tokenData, error: tokenError } = await supabase.rpc('validate_participant_token', {
        token_input: accessToken
      })

      if (tokenError || !tokenData || tokenData.length === 0) {
        throw new Error('Invalid access token')
      }

      const participantData = tokenData[0]

      // Get participant details including group
      const { data: participantDetails, error: participantError } = await supabase
        .from('participants')
        .select('id, name, room_id, group_id')
        .eq('access_token', accessToken)
        .single()

      if (participantError) throw participantError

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

      // Store the session transfer data in localStorage with expiration
      const sessionData: SessionTransferData = {
        transfer_token: transferToken,
        participant_id: participantDetails.id,
        participant_name: participantDetails.name,
        room_id: participantDetails.room_id,
        room_name: participantData.room_name,
        group_name: groupName,
        access_token: accessToken,
        expires_at: expiresAt
      }

      // Store in localStorage for cross-context access
      localStorage.setItem(`splitex_transfer_${transferToken}`, JSON.stringify(sessionData))

      return sessionData
    }
  })
}

export function useValidateSessionTransfer(transferToken: string | undefined) {
  return useQuery({
    queryKey: ['session-transfer', transferToken],
    queryFn: async (): Promise<SessionTransferData | null> => {
      if (!transferToken) {
        return null
      }

      const storedData = localStorage.getItem(`splitex_transfer_${transferToken}`)
      if (!storedData) {
        throw new Error('Session transfer not found')
      }

      const sessionData: SessionTransferData = JSON.parse(storedData)

      // Check if transfer token has expired
      if (new Date() > new Date(sessionData.expires_at)) {
        localStorage.removeItem(`splitex_transfer_${transferToken}`)
        throw new Error('Session transfer expired')
      }

      // Verify the access token is still valid
      const { data, error } = await supabase.rpc('validate_participant_token', {
        token_input: sessionData.access_token
      })

      if (error || !data || data.length === 0) {
        localStorage.removeItem(`splitex_transfer_${transferToken}`)
        throw new Error('Access token is no longer valid')
      }

      return sessionData
    },
    enabled: !!transferToken,
    staleTime: 0,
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