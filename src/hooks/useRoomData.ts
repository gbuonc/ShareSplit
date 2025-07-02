import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

interface Room {
  id: number
  name: string
  created_at: string
}

interface Group {
  id: number
  name: string
  room_id: number
  participants?: Participant[]
}

interface Participant {
  id: number
  name: string
  access_token: string
  token_used: boolean
  created_at: string
  group_id: number | null
  groups?: { name: string } | null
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

export interface RoomData {
  room: Room
  groups: Group[]
  participants: Participant[]
  expenses: Expense[]
}

export function useRoomData(roomId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['room', roomId],
    queryFn: async (): Promise<RoomData> => {
      if (!roomId || !userId) {
        throw new Error('Room ID and User ID are required')
      }

      // Fetch room details
      const { data: roomData, error: roomError } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .eq('admin_id', userId)
        .single()

      if (roomError) throw roomError

      // Fetch groups
      const { data: groupsData, error: groupsError } = await supabase
        .from('groups')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })

      if (groupsError) throw groupsError

      // Fetch participants with group information
      const { data: participantsData, error: participantsError } = await supabase
        .from('participants')
        .select(`
          *,
          groups(name)
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })

      if (participantsError) throw participantsError

      // Fetch expenses
      const { data: expensesData, error: expensesError } = await supabase
        .from('expenses')
        .select(`
          *,
          participants(name)
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false })

      if (expensesError) throw expensesError

      return {
        room: roomData,
        groups: groupsData || [],
        participants: participantsData || [],
        expenses: expensesData || []
      }
    },
    enabled: !!roomId && !!userId,
    staleTime: 1000 * 60, // 1 minute
  })
} 