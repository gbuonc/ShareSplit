import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

interface AddExpenseData {
  description: string
  amount: number
  roomId: number
  participantId: number
}

interface CreateParticipantData {
  name: string
  roomId: number
  groupId: number | null
}

interface CreateGroupData {
  name: string
  roomId: number
}

interface AssignParticipantData {
  participantId: number
  groupId: number | null
}

interface RegenerateTokenData {
  participantId: number
  roomId: number
}

interface EnableTokenReuseData {
  participantId: number
  roomId: number
}

export function useAddExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: AddExpenseData) => {
      const { error } = await supabase
        .from('expenses')
        .insert([
          {
            description: data.description.trim(),
            amount: data.amount,
            room_id: data.roomId,
            paid_by_participant_id: data.participantId
          }
        ])

      if (error) throw error
    },
    onSuccess: (_, variables) => {
      // Invalidate relevant queries for both admin and participant views
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['participant-expenses', variables.roomId] })
      queryClient.invalidateQueries({ queryKey: ['group-balance'] })
      queryClient.invalidateQueries({ queryKey: ['entity-expenses'] })
    },
  })
}

export function useCreateParticipant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateParticipantData) => {
      const participantData = {
        name: data.name.trim(),
        room_id: data.roomId,
        group_id: data.groupId
      }

      const { error } = await supabase
        .from('participants')
        .insert([participantData])

      if (error) throw error
    },
    onSuccess: (_, variables) => {
      // Invalidate room data to refetch participants
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
    },
  })
}

export function useCreateGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateGroupData) => {
      const { error } = await supabase
        .from('groups')
        .insert([
          {
            name: data.name.trim(),
            room_id: data.roomId
          }
        ])

      if (error) throw error
    },
    onSuccess: (_, variables) => {
      // Invalidate room data to refetch groups
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
    },
  })
}

export function useAssignParticipantToGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: AssignParticipantData) => {
      const { error } = await supabase
        .from('participants')
        .update({ group_id: data.groupId })
        .eq('id', data.participantId)

      if (error) throw error
      return data
    },
    onSuccess: () => {
      // We need to find which room this participant belongs to
      // For now, invalidate all room queries - this could be optimized
      queryClient.invalidateQueries({ queryKey: ['room'] })
      queryClient.invalidateQueries({ queryKey: ['group-balance'] })
      queryClient.invalidateQueries({ queryKey: ['entity-expenses'] })
    },
  })
}

export function useDeleteRoom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (roomId: number) => {
      const { error } = await supabase
        .from('rooms')
        .delete()
        .eq('id', roomId)

      if (error) throw error
    },
    onSuccess: () => {
      // Invalidate admin dashboard queries
      queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })
    },
  })
}

export function useRegenerateToken() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: RegenerateTokenData) => {
      // Generate a new UUID token
      const newToken = crypto.randomUUID()
      
      const { error } = await supabase
        .from('participants')
        .update({ 
          access_token: newToken,
          token_used: false 
        })
        .eq('id', data.participantId)

      if (error) throw error
      return { newToken }
    },
    onSuccess: (_, variables) => {
      // Invalidate room data to refetch participant with new token
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
    },
  })
}

export function useEnableTokenReuse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: EnableTokenReuseData) => {
      // Reset token_used to false to allow reuse (for PWA scenarios)
      const { error } = await supabase
        .from('participants')
        .update({ 
          token_used: false,
          // Also update a timestamp to track when reuse was enabled
          updated_at: new Date().toISOString()
        })
        .eq('id', data.participantId)
        .eq('room_id', data.roomId)

      if (error) throw error
    },
    onSuccess: (_, variables) => {
      // Invalidate room data to refetch participant with updated token status
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
    },
  })
}

export function useDeleteParticipant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ participantId, roomId }: { participantId: number, roomId: string }) => {
      const { error } = await supabase
        .from('participants')
        .delete()
        .eq('id', participantId)
      if (error) throw error
      return { roomId };
    },
    onSuccess: (_, variables) => {
      // Invalidate room data to refetch participants
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId] });
    },
  });
}

export function useDeleteGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ groupId, roomId }: { groupId: number, roomId: string }) => {
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId)
      if (error) throw error
      return { roomId };
    },
    onSuccess: (_, variables) => {
      // Invalidate room data to refetch groups and participants
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId] });
    },
  });
} 