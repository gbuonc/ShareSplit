import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// Define expense type for optimistic updates
interface OptimisticExpense {
  id: number
  description: string
  amount: number
  created_at: string
  paid_by_participant_id: number
  split_type?: string
  participants: { name: string }
  _optimistic?: boolean
}

interface AddExpenseData {
  description: string
  amount: number
  roomId: number
  participantId: number
  splitType: string
}

interface CreateParticipantData {
  name: string
  roomId: number
  groupId: number | null
  admin_user_id?: string | null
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

interface UpdateExpenseData {
  id: number
  description: string
  amount: number
  splitType: string
  participantId: number
}

interface DeleteExpenseData {
  id: number
  participantId: number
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
            paid_by_participant_id: data.participantId,
            split_type: data.splitType
          }
        ])

      if (error) throw error
    },
    // Optimistic update - immediately update UI
    onMutate: async (newExpense) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['participant-expenses', newExpense.roomId] })

      // Snapshot previous value
      const previousExpenses = queryClient.getQueryData(['participant-expenses', newExpense.roomId])

      // Optimistically update to new value
      queryClient.setQueryData(['participant-expenses', newExpense.roomId], (old: OptimisticExpense[] | undefined) => {
        if (!old) return []
        
        const optimisticExpense: OptimisticExpense = {
          id: Date.now(), // Temporary ID
          description: newExpense.description.trim(),
          amount: newExpense.amount,
          created_at: new Date().toISOString(),
          paid_by_participant_id: newExpense.participantId,
          split_type: newExpense.splitType,
          participants: { name: 'You' }, // We don't have participant name in context
          _optimistic: true // Flag to identify optimistic updates
        }
        
        return [optimisticExpense, ...old]
      })

      // Return context with rollback function
      return { previousExpenses }
    },
    // Rollback on error
    onError: (_err, newExpense, context) => {
      if (context?.previousExpenses) {
        queryClient.setQueryData(['participant-expenses', newExpense.roomId], context.previousExpenses)
      }
    },
    // Refetch on success to get real data
    onSuccess: (_, variables) => {
      // Invalidate relevant queries to get fresh data
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['participant-expenses', variables.roomId] })
      queryClient.invalidateQueries({ queryKey: ['group-balance'] })
      queryClient.invalidateQueries({ queryKey: ['entity-expenses'] })
      queryClient.invalidateQueries({ queryKey: ['entityExpensesWithSplitTypes'] })
      // Also invalidate the unified query
      queryClient.invalidateQueries({ queryKey: ['unified-participant-data'] })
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
        group_id: data.groupId,
        admin_user_id: data.admin_user_id || null
      }

      const { data: createdParticipant, error } = await supabase
        .from('participants')
        .insert([participantData])
        .select()
        .single()

      if (error) throw error
      return createdParticipant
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
      const { data: createdGroup, error } = await supabase
        .from('groups')
        .insert([
          {
            name: data.name.trim(),
            room_id: data.roomId
          }
        ])
        .select()
        .single()

      if (error) throw error
      return createdGroup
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
      queryClient.invalidateQueries({ queryKey: ['room'] })
      queryClient.invalidateQueries({ queryKey: ['group-balance'] })
      queryClient.invalidateQueries({ queryKey: ['entity-expenses'] })
      // Also invalidate the unified query
      queryClient.invalidateQueries({ queryKey: ['unified-participant-data'] })
    },
  })
}

export function useCreateRoom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: { name: string, admin_id: string }) => {
      const { error } = await supabase
        .from('rooms')
        .insert([data])

      if (error) throw error
    },
    onSuccess: (_, variables) => {
      // Invalidate admin dashboard queries to refetch the room list
      // Use the specific user ID to invalidate the correct query
      queryClient.invalidateQueries({ queryKey: ['admin-rooms', variables.admin_id] })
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
      // Invalidate all admin dashboard queries since we don't have the user ID here
      // This will invalidate all admin-rooms queries for all users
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
      
      // Generate a new invitation code using the database function
      const { data: invitationCodeResult, error: invitationError } = await supabase
        .rpc('generate_invitation_code')
      
      if (invitationError) throw invitationError
      
      const { error } = await supabase
        .from('participants')
        .update({ 
          access_token: newToken,
          invitation_code: invitationCodeResult,
          token_used: false
        })
        .eq('id', data.participantId)

      if (error) throw error
      return { newToken, newInvitationCode: invitationCodeResult }
    },
    onSuccess: (_, variables) => {
      // Invalidate all queries that might contain token information
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['validate-token'] })
      queryClient.invalidateQueries({ queryKey: ['participant-data'] })
      queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })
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

export function useUpdateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: UpdateExpenseData) => {
      // First verify the participant owns this expense
      const { data: expenseData, error: checkError } = await supabase
        .from('expenses')
        .select('paid_by_participant_id, room_id')
        .eq('id', data.id)
        .single()

      if (checkError) throw checkError
      if (expenseData.paid_by_participant_id !== data.participantId) {
        throw new Error('You can only edit your own expenses')
      }

      const { error } = await supabase
        .from('expenses')
        .update({
          description: data.description.trim(),
          amount: data.amount,
          split_type: data.splitType
        })
        .eq('id', data.id)
        .eq('paid_by_participant_id', data.participantId)

      if (error) throw error
      return { roomId: expenseData.room_id }
    },
    // Optimistic update for editing
    onMutate: async (updatedExpense) => {
      // Get room ID first to determine cache key
      const { data: expenseData } = await supabase
        .from('expenses')
        .select('room_id')
        .eq('id', updatedExpense.id)
        .single()
      
      if (!expenseData) return

      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['participant-expenses', expenseData.room_id] })

      // Snapshot previous value
      const previousExpenses = queryClient.getQueryData(['participant-expenses', expenseData.room_id])

      // Optimistically update
      queryClient.setQueryData(['participant-expenses', expenseData.room_id], (old: OptimisticExpense[] | undefined) => {
        if (!old) return []
        
        return old.map(expense => 
          expense.id === updatedExpense.id 
            ? { 
                ...expense, 
                description: updatedExpense.description.trim(),
                amount: updatedExpense.amount,
                split_type: updatedExpense.splitType,
                _optimistic: true
              }
            : expense
        )
      })

      return { previousExpenses, roomId: expenseData.room_id }
    },
    // Rollback on error
    onError: (_err, _updatedExpense, context) => {
      if (context?.previousExpenses && context?.roomId) {
        queryClient.setQueryData(['participant-expenses', context.roomId], context.previousExpenses)
      }
    },
    onSuccess: (data) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['room', data.roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['participant-expenses', data.roomId] })
      queryClient.invalidateQueries({ queryKey: ['group-balance'] })
      queryClient.invalidateQueries({ queryKey: ['entity-expenses'] })
      queryClient.invalidateQueries({ queryKey: ['entityExpensesWithSplitTypes'] })
      // Also invalidate the unified query
      queryClient.invalidateQueries({ queryKey: ['unified-participant-data'] })
    },
  })
}

export function useDeleteExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: DeleteExpenseData) => {
      // First verify the participant owns this expense
      const { data: expenseData, error: checkError } = await supabase
        .from('expenses')
        .select('paid_by_participant_id, room_id')
        .eq('id', data.id)
        .single()

      if (checkError) throw checkError
      if (expenseData.paid_by_participant_id !== data.participantId) {
        throw new Error('You can only delete your own expenses')
      }

      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', data.id)
        .eq('paid_by_participant_id', data.participantId)

      if (error) throw error
      return { roomId: expenseData.room_id }
    },
    onSuccess: () => {
      // Invalidate all queries that might contain expense information
      queryClient.invalidateQueries({ queryKey: ['room'] })
      queryClient.invalidateQueries({ queryKey: ['participant-expenses'] })
      queryClient.invalidateQueries({ queryKey: ['group-balance'] })
      queryClient.invalidateQueries({ queryKey: ['entity-expenses'] })
      queryClient.invalidateQueries({ queryKey: ['unified-participant-data'] })
    },
  })
}

export function useUpdateRoomName() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ roomId, name }: { roomId: number; name: string }) => {
      const { error } = await supabase
        .from('rooms')
        .update({ name: name.trim() })
        .eq('id', roomId)

      if (error) throw error
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['room', variables.roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })
    },
  })
}

export function useUpdateGroupName() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, name }: { groupId: number; name: string }) => {
      const { error } = await supabase
        .from('groups')
        .update({ name: name.trim() })
        .eq('id', groupId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room'] })
    },
  })
}

export function useUpdateParticipantName() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ participantId, name }: { participantId: number; name: string }) => {
      const { error } = await supabase
        .from('participants')
        .update({ name: name.trim() })
        .eq('id', participantId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room'] })
    },
  })
} 