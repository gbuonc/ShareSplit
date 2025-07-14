import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import type { AccessedRoom, ParticipantContextType } from '@/types/participant'
import { saveSession, loadSession, clearSession, loadAccessedRooms, addAccessedRoom as addAccessedRoomToStorage } from '@/lib/storage'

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
    // Load participant data from IndexedDB on mount
    const loadData = async () => {
      try {
        // Load current session
        const session = await loadSession()
        if (session) {
          setParticipantId(session.participantId)
          setRoomId(session.roomId)
          setParticipantName(session.participantName)
          setAccessToken(session.accessToken)
        }

        // Load accessed rooms history
        const rooms = await loadAccessedRooms()
        setAccessedRooms(rooms)
      } catch (error) {
        console.error('Error loading data from IndexedDB:', error)
        // Fallback to localStorage for migration
        await migrateFromLocalStorage()
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  // Migration function to move data from localStorage to IndexedDB
  const migrateFromLocalStorage = async () => {
    try {
      const storedParticipantId = localStorage.getItem('shareSplit_participant_id')
    const storedRoomId = localStorage.getItem('shareSplit_room_id')
    const storedParticipantName = localStorage.getItem('shareSplit_participant_name')
    const storedAccessToken = localStorage.getItem('shareSplit_access_token')
    const storedAccessedRooms = localStorage.getItem('shareSplit_accessed_rooms')

      // Migrate session data
      if (storedParticipantId && storedRoomId && storedParticipantName && storedAccessToken) {
        const session = {
          participantId: parseInt(storedParticipantId),
          roomId: parseInt(storedRoomId),
          participantName: storedParticipantName,
          accessToken: storedAccessToken
        }
        
        await saveSession(session)
        setParticipantId(session.participantId)
        setRoomId(session.roomId)
        setParticipantName(session.participantName)
        setAccessToken(session.accessToken)

        // Clear localStorage after migration
            localStorage.removeItem('shareSplit_participant_id')
    localStorage.removeItem('shareSplit_room_id')
    localStorage.removeItem('shareSplit_participant_name')
    localStorage.removeItem('shareSplit_access_token')
      }

      // Migrate accessed rooms
      if (storedAccessedRooms) {
        try {
          const rooms = JSON.parse(storedAccessedRooms)
          if (Array.isArray(rooms)) {
            for (const room of rooms) {
              await addAccessedRoomToStorage(room)
            }
            const migratedRooms = await loadAccessedRooms()
            setAccessedRooms(migratedRooms)
          }
          // Clear localStorage after migration
          localStorage.removeItem('shareSplit_accessed_rooms')
        } catch (error) {
          console.error('Error migrating accessed rooms:', error)
        }
      }
    } catch (error) {
      console.error('Error during migration:', error)
    }
  }

  const addAccessedRoom = useCallback(async (roomId: number, roomName: string, participantId: number, participantName: string, accessToken: string) => {
    const newRoom: AccessedRoom = {
      roomId,
      roomName,
      participantId,
      participantName,
      accessToken,
      accessedAt: new Date().toISOString()
    }

    try {
      await addAccessedRoomToStorage(newRoom)
      // Reload the accessed rooms to ensure UI is updated
      const updatedRooms = await loadAccessedRooms()
      setAccessedRooms(updatedRooms)
    } catch (error) {
      console.error('Error adding accessed room:', error)
    }
  }, [])

  const setParticipant = useCallback(async (id: number, roomId: number, name: string, token: string, roomName: string) => {
    setParticipantId(id)
    setRoomId(roomId)
    setParticipantName(name)
    setAccessToken(token)

    // Persist current session to IndexedDB
    try {
      await saveSession({
        participantId: id,
        roomId,
        participantName: name,
        accessToken: token
      })

      // Add to accessed rooms history
      await addAccessedRoom(roomId, roomName, id, name, token)
    } catch (error) {
      console.error('Error saving session:', error)
    }
  }, [addAccessedRoom])

  const clearParticipant = useCallback(async () => {
    setParticipantId(null)
    setRoomId(null)
    setParticipantName(null)
    setAccessToken(null)

    // Clear current session from IndexedDB (but keep accessed rooms history)
    try {
      await clearSession()
    } catch (error) {
      console.error('Error clearing session:', error)
    }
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