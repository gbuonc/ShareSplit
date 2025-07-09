import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface UseRealtimeSyncOptions {
  roomId?: number
  enabled?: boolean
}

// Type for database record with room_id
interface DatabaseRecord {
  room_id?: number
  [key: string]: unknown
}

export function useRealtimeSync({ roomId, enabled = true }: UseRealtimeSyncOptions) {
  const queryClient = useQueryClient()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !roomId) {
      return
    }

    setError(null)

    // Create a single channel for the room
    const channel = supabase.channel(`room_${roomId}`, {
      config: {
        broadcast: { self: false }
      }
    })

    // Subscribe to expenses table changes
    channel
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'expenses',
          filter: `room_id=eq.${roomId}`
        },
        () => {
          // Invalidate and refetch expenses data
          queryClient.invalidateQueries({ 
            queryKey: ['participant-expenses', roomId] 
          })
          
          // Also invalidate balance calculations that depend on expenses
          queryClient.invalidateQueries({ 
            queryKey: ['group-balance'] 
          })
          queryClient.invalidateQueries({ 
            queryKey: ['entityExpensesWithSplitTypes'] 
          })
          
          // For admin views
          queryClient.invalidateQueries({ 
            queryKey: ['room', roomId.toString()] 
          })
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public', 
          table: 'participants',
          filter: `room_id=eq.${roomId}`
        },
        () => {
          // Invalidate participant-related queries
          queryClient.invalidateQueries({ 
            queryKey: ['room', roomId.toString()] 
          })
          queryClient.invalidateQueries({ 
            queryKey: ['group-balance'] 
          })
          queryClient.invalidateQueries({ 
            queryKey: ['entityExpensesWithSplitTypes'] 
          })
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'groups', 
          filter: `room_id=eq.${roomId}`
        },
        () => {
          // Invalidate group-related queries
          queryClient.invalidateQueries({ 
            queryKey: ['room', roomId.toString()] 
          })
          queryClient.invalidateQueries({ 
            queryKey: ['group-balance'] 
          })
          queryClient.invalidateQueries({ 
            queryKey: ['entityExpensesWithSplitTypes'] 
          })
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          setIsConnected(true)
          setError(null)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setIsConnected(false)
          setError(err?.message || `Connection failed: ${status}`)
        } else {
          setIsConnected(false)
        }
      })

    channelRef.current = channel

    // Cleanup function
    return () => {
      setIsConnected(false)
      setError(null)
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [roomId, enabled, queryClient])

  // Return connection status and error
  return {
    isConnected,
    error
  }
}

// Hook for admin users to sync across all their rooms
export function useAdminRealtimeSync({ userId, enabled = true }: { userId?: string, enabled?: boolean }) {
  const queryClient = useQueryClient()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !userId) {
      return
    }

    setError(null)

    // Create admin channel
    const channel = supabase.channel(`admin_${userId}`, {
      config: {
        broadcast: { self: false }
      }
    })

    // Listen to all rooms changes for this admin
    channel
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rooms',
          filter: `admin_id=eq.${userId}`
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'participants'
        },
        (payload) => {
          // This will update participant counts in admin dashboard
          queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
          
          // Also update specific room if we have the room_id
          if (payload.new && typeof payload.new === 'object' && 'room_id' in payload.new) {
            const roomId = (payload.new as DatabaseRecord).room_id
            if (roomId) {
              queryClient.invalidateQueries({ 
                queryKey: ['room', roomId.toString()] 
              })
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expenses'
        },
        (payload) => {
          // Update admin dashboard totals
          queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
          
          // Also update specific room if we have the room_id
          if (payload.new && typeof payload.new === 'object' && 'room_id' in payload.new) {
            const roomId = (payload.new as DatabaseRecord).room_id
            if (roomId) {
              queryClient.invalidateQueries({ 
                queryKey: ['room', roomId.toString()] 
              })
            }
          }
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          setIsConnected(true)
          setError(null)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setIsConnected(false)
          setError(err?.message || `Connection failed: ${status}`)
        } else {
          setIsConnected(false)
        }
      })

    channelRef.current = channel

    return () => {
      setIsConnected(false)
      setError(null)
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [userId, enabled, queryClient])

  return {
    isConnected,
    error
  }
} 