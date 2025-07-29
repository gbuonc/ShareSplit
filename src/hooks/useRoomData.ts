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

export interface Participant {
  id: number
  name: string
  access_token: string
  token_used: boolean
  created_at: string
  group_id: number | null
  admin_user_id: string | null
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

interface AdminRoom {
  id: number
  name: string
  created_at: string
  participant_count: number
  total_expenses: number
  participant_name?: string // Optional for admin participant rooms
  participant_id?: number // Add participant ID for admin participant rooms
  access_token?: string // Add access token for admin participant rooms
}

interface RoomWithParticipants {
  id: number
  name: string
  created_at: string
  participants: { id: number }[]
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

export function useAdminRooms(userId: string | undefined) {
  return useQuery({
    queryKey: ['admin-rooms', userId],
    queryFn: async (): Promise<AdminRoom[]> => {
      if (!userId) {
        throw new Error('User ID is required')
      }

      const { data, error } = await supabase
        .from('rooms')
        .select(`
          id,
          name,
          created_at,
          participants(id),
          expenses(amount)
        `)
        .eq('admin_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error

      // Transform the data to match AdminRoom interface
      return (data || []).map((room: any) => {
        // Calculate total expenses for the room
        const totalExpenses = room.expenses?.reduce((sum: number, expense: { amount: number }) => sum + expense.amount, 0) || 0
        
        return {
          id: room.id,
          name: room.name,
          created_at: room.created_at,
          participant_count: room.participants?.length || 0,
          total_expenses: totalExpenses
        }
      })
    },
    enabled: !!userId,
    staleTime: 1000 * 60, // 1 minute
  })
}

export function useAdminParticipantRooms(userId: string | undefined) {
  return useQuery({
    queryKey: ['admin-participant-rooms', userId],
    queryFn: async (): Promise<AdminRoom[]> => {
      if (!userId) {
        throw new Error('User ID is required')
      }

      const { data, error } = await supabase
        .from('participants')
        .select(`
          id,
          name,
          access_token,
          room_id,
          rooms!inner(
            id,
            name,
            created_at,
            participants(id),
            expenses(amount)
          )
        `)
        .eq('admin_user_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error

      // Transform the data to match AdminRoom interface
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (data || []).map((participant: any) => {
        // Calculate total expenses for the room
        const totalExpenses = participant.rooms.expenses?.reduce((sum: number, expense: { amount: number }) => sum + expense.amount, 0) || 0
        
        return {
          id: participant.rooms.id,
          name: participant.rooms.name,
          created_at: participant.rooms.created_at,
          participant_count: participant.rooms.participants?.length || 0,
          total_expenses: totalExpenses,
          participant_name: participant.name, // Add participant name for display
          participant_id: participant.id, // Add participant ID
          access_token: participant.access_token // Add access token
        }
      })
    },
    enabled: !!userId,
    staleTime: 1000 * 60, // 1 minute
  })
} 