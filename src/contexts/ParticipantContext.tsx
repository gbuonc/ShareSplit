import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import type { AccessedRoom, ParticipantContextType } from '@/types/participant'

const ParticipantContext = createContext<ParticipantContextType | undefined>(undefined)

interface ParticipantProviderProps {
  children: ReactNode
}

export function ParticipantProvider({ children }: ParticipantProviderProps) {
  const [participantId, setParticipantId] = useState<number | null>(null)
  const [roomId, setRoomId] = useState<number | null>(null)
  const [participantName, setParticipantName] = useState<string | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [accessedRooms, setAccessedRooms] = useState<AccessedRoom[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Load participant data from localStorage on mount
    const storedParticipantId = localStorage.getItem('linkease_participant_id')
    const storedRoomId = localStorage.getItem('linkease_room_id')
    const storedParticipantName = localStorage.getItem('linkease_participant_name')
    const storedAccessToken = localStorage.getItem('linkease_access_token')
    const storedAccessedRooms = localStorage.getItem('linkease_accessed_rooms')

    if (storedParticipantId && storedRoomId && storedParticipantName && storedAccessToken) {
      setParticipantId(parseInt(storedParticipantId))
      setRoomId(parseInt(storedRoomId))
      setParticipantName(storedParticipantName)
      setAccessToken(storedAccessToken)
    }

    if (storedAccessedRooms) {
      try {
        setAccessedRooms(JSON.parse(storedAccessedRooms))
      } catch (error) {
        console.error('Error parsing accessed rooms:', error)
        setAccessedRooms([])
      }
    }
    
    // Mark loading as complete
    setIsLoading(false)
  }, [])

  const addAccessedRoom = useCallback((roomId: number, roomName: string, participantId: number, participantName: string, accessToken: string) => {
    const newRoom: AccessedRoom = {
      roomId,
      roomName,
      participantId,
      participantName,
      accessToken,
      accessedAt: new Date().toISOString()
    }

    setAccessedRooms(prev => {
      // Remove existing entry for this room if it exists
      const filtered = prev.filter(room => room.roomId !== roomId)
      // Add new entry at the beginning
      const updated = [newRoom, ...filtered]
      
      // Persist to localStorage
      localStorage.setItem('linkease_accessed_rooms', JSON.stringify(updated))
      return updated
    })
  }, [])

  const setParticipant = useCallback((id: number, roomId: number, name: string, token: string, roomName: string) => {
    setParticipantId(id)
    setRoomId(roomId)
    setParticipantName(name)
    setAccessToken(token)

    // Persist current session to localStorage
    localStorage.setItem('linkease_participant_id', id.toString())
    localStorage.setItem('linkease_room_id', roomId.toString())
    localStorage.setItem('linkease_participant_name', name)
    localStorage.setItem('linkease_access_token', token)

    // Add to accessed rooms history
    addAccessedRoom(roomId, roomName, id, name, token)
  }, [addAccessedRoom])

  const clearParticipant = useCallback(() => {
    setParticipantId(null)
    setRoomId(null)
    setParticipantName(null)
    setAccessToken(null)

    // Clear current session from localStorage (but keep accessed rooms history)
    localStorage.removeItem('linkease_participant_id')
    localStorage.removeItem('linkease_room_id')
    localStorage.removeItem('linkease_participant_name')
    localStorage.removeItem('linkease_access_token')
  }, [])

  const value = {
    participantId,
    roomId,
    participantName,
    accessToken,
    accessedRooms,
    isLoading,
    setParticipant,
    clearParticipant,
    addAccessedRoom,
  }

  return (
    <ParticipantContext.Provider value={value}>
      {children}
    </ParticipantContext.Provider>
  )
}

export function useParticipant() {
  const context = useContext(ParticipantContext)
  if (context === undefined) {
    throw new Error('useParticipant must be used within a ParticipantProvider')
  }
  return context
} 