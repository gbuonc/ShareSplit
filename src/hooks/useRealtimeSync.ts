import { useEffect, useRef, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface UseRealtimeSyncOptions {
  roomId?: number
  enabled?: boolean
}



export function useRealtimeSync({ roomId, enabled = true }: UseRealtimeSyncOptions) {
  const queryClient = useQueryClient()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Track if we should attempt to reconnect
  const shouldReconnectRef = useRef(true)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastActivityRef = useRef(Date.now())
  const connectionAttemptsRef = useRef(0)
  const maxReconnectAttempts = 5

  // Invalidate all relevant queries when data changes
  const invalidateQueries = useCallback(() => {
    if (!roomId) return
    
    // Track activity
    lastActivityRef.current = Date.now()
    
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
    // Also invalidate the unified query
    queryClient.invalidateQueries({ 
      queryKey: ['unified-participant-data'] 
    })
    
    // For admin views
    queryClient.invalidateQueries({ 
      queryKey: ['room', roomId.toString()] 
    })
  }, [queryClient, roomId])

  // Handle manual refresh when coming back to foreground
  const handleVisibilityChange = useCallback(() => {
    if (document.visibilityState === 'visible' && roomId) {
      // Force refresh data when page becomes visible
      // This handles cases where WebSocket was disconnected in background
      invalidateQueries()
      
      // If we lost connection, try to reconnect (but limit attempts)
      if (!isConnected && shouldReconnectRef.current && connectionAttemptsRef.current < maxReconnectAttempts) {
        // Small delay to avoid rapid reconnection attempts
        setTimeout(() => {
          if (channelRef.current) {
            supabase.removeChannel(channelRef.current)
          }
          setupChannel()
        }, 1000)
      }
    }
  }, [roomId, isConnected, invalidateQueries])

  // Handle network status changes
  const handleOnline = useCallback(() => {
    if (shouldReconnectRef.current && roomId && connectionAttemptsRef.current < maxReconnectAttempts) {
      // Reconnect when network comes back
      setTimeout(() => {
        if (channelRef.current) {
          supabase.removeChannel(channelRef.current)
        }
        setupChannel()
      }, 2000) // Wait a bit for network to stabilize
    }
  }, [roomId])

  // Setup WebSocket channel
  const setupChannel = useCallback(() => {
    if (!enabled || !roomId || !shouldReconnectRef.current) return

    // Limit reconnection attempts
    if (connectionAttemptsRef.current >= maxReconnectAttempts) {
      setError('Max reconnection attempts reached. Please refresh the page.')
      return
    }

    setError(null)
    connectionAttemptsRef.current++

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
        (payload) => {
          // Only invalidate if we have a valid payload
          if (payload && payload.new) {
            invalidateQueries()
          }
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
        (payload) => {
          // Only invalidate if we have a valid payload
          if (payload && payload.new) {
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
            // Also invalidate the unified query
            queryClient.invalidateQueries({ 
              queryKey: ['unified-participant-data'] 
            })
          }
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
        (payload) => {
          // Only invalidate if we have a valid payload
          if (payload && payload.new) {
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
            // Also invalidate the unified query
            queryClient.invalidateQueries({ 
              queryKey: ['unified-participant-data'] 
            })
          }
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          setIsConnected(true)
          setError(null)
          connectionAttemptsRef.current = 0 // Reset attempts on successful connection
          // Clear any pending reconnection attempts
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current)
            reconnectTimeoutRef.current = null
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setIsConnected(false)
          setError(err?.message || `Connection failed: ${status}`)
          
          // Attempt reconnection if we should and we're in foreground
          if (shouldReconnectRef.current && document.visibilityState === 'visible' && connectionAttemptsRef.current < maxReconnectAttempts) {
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current)
            }
            
            // Exponential backoff: start with 3 seconds, max 30 seconds
            const timeSinceLastActivity = Date.now() - lastActivityRef.current
            const baseDelay = Math.min(3000 + (timeSinceLastActivity / 10), 30000)
            
            reconnectTimeoutRef.current = setTimeout(() => {
              if (shouldReconnectRef.current) {
                setupChannel()
              }
            }, baseDelay)
          }
        } else {
          setIsConnected(false)
        }
      })

    channelRef.current = channel
  }, [roomId, enabled, queryClient, invalidateQueries])

  useEffect(() => {
    if (!enabled || !roomId) return

    shouldReconnectRef.current = true
    connectionAttemptsRef.current = 0 // Reset attempts when roomId changes
    setupChannel()

    // Listen for page visibility changes (app going to background/foreground)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    // Listen for network status changes
    window.addEventListener('online', handleOnline)
    
    // Listen for page focus (additional fallback)
    window.addEventListener('focus', handleVisibilityChange)

    // Cleanup function
    return () => {
      shouldReconnectRef.current = false
      setIsConnected(false)
      setError(null)
      connectionAttemptsRef.current = 0
      
      // Clear reconnection timeout
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }
      
      // Remove event listeners
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('focus', handleVisibilityChange)
      
      // Clean up channel
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [roomId, enabled, setupChannel, handleVisibilityChange, handleOnline])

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
  
  // Track if we should attempt to reconnect
  const shouldReconnectRef = useRef(true)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const connectionAttemptsRef = useRef(0)
  const maxReconnectAttempts = 5

  // Handle manual refresh when coming back to foreground
  const handleVisibilityChange = useCallback(() => {
    if (document.visibilityState === 'visible' && userId) {
      // Force refresh admin data when page becomes visible
      queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
      
      // If we lost connection, try to reconnect (but limit attempts)
      if (!isConnected && shouldReconnectRef.current && connectionAttemptsRef.current < maxReconnectAttempts) {
        setTimeout(() => {
          if (channelRef.current) {
            supabase.removeChannel(channelRef.current)
          }
          setupAdminChannel()
        }, 1000)
      }
    }
  }, [userId, isConnected, queryClient])

  // Setup admin WebSocket channel
  const setupAdminChannel = useCallback(() => {
    if (!enabled || !userId || !shouldReconnectRef.current) return

    // Limit reconnection attempts
    if (connectionAttemptsRef.current >= maxReconnectAttempts) {
      setError('Max reconnection attempts reached. Please refresh the page.')
      return
    }

    setError(null)
    connectionAttemptsRef.current++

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
        (payload) => {
          // Only invalidate if we have a valid payload
          if (payload && payload.new) {
            queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'participants',
          filter: `room_id=in.(select id from rooms where admin_id='${userId}')`
        },
        (payload) => {
          // Only invalidate if we have a valid payload
          if (payload && payload.new) {
            queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expenses',
          filter: `room_id=in.(select id from rooms where admin_id='${userId}')`
        },
        (payload) => {
          // Only invalidate if we have a valid payload
          if (payload && payload.new) {
            queryClient.invalidateQueries({ queryKey: ['admin-rooms', userId] })
          }
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          setIsConnected(true)
          setError(null)
          connectionAttemptsRef.current = 0 // Reset attempts on successful connection
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setIsConnected(false)
          setError(err?.message || `Connection failed: ${status}`)
          
          // Attempt reconnection if we should and we're in foreground
          if (shouldReconnectRef.current && document.visibilityState === 'visible' && connectionAttemptsRef.current < maxReconnectAttempts) {
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current)
            }
            
            // Exponential backoff: start with 3 seconds, max 30 seconds
            const baseDelay = Math.min(3000 * Math.pow(2, connectionAttemptsRef.current - 1), 30000)
            
            reconnectTimeoutRef.current = setTimeout(() => {
              if (shouldReconnectRef.current) {
                setupAdminChannel()
              }
            }, baseDelay)
          }
        } else {
          setIsConnected(false)
        }
      })

    channelRef.current = channel
  }, [userId, enabled, queryClient])

  useEffect(() => {
    if (!enabled || !userId) return

    shouldReconnectRef.current = true
    connectionAttemptsRef.current = 0 // Reset attempts when userId changes
    setupAdminChannel()

    // Listen for page visibility changes
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    // Listen for network status changes
    window.addEventListener('online', () => {
      if (shouldReconnectRef.current && connectionAttemptsRef.current < maxReconnectAttempts) {
        setTimeout(() => {
          if (channelRef.current) {
            supabase.removeChannel(channelRef.current)
          }
          setupAdminChannel()
        }, 2000)
      }
    })

    // Cleanup function
    return () => {
      shouldReconnectRef.current = false
      setIsConnected(false)
      setError(null)
      connectionAttemptsRef.current = 0
      
      // Clear reconnection timeout
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }
      
      // Remove event listeners
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      
      // Clean up channel
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [userId, enabled, setupAdminChannel, handleVisibilityChange])

  // Return connection status and error
  return {
    isConnected,
    error
  }
} 