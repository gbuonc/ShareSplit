import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'

interface ParticipantContextType {
  participantId: number | null
  roomId: number | null
  participantName: string | null
  accessToken: string | null
  setParticipant: (id: number, roomId: number, name: string, token: string) => void
  clearParticipant: () => void
}

const ParticipantContext = createContext<ParticipantContextType | undefined>(undefined)

export function useParticipant() {
  const context = useContext(ParticipantContext)
  if (context === undefined) {
    throw new Error('useParticipant must be used within a ParticipantProvider')
  }
  return context
}

interface ParticipantProviderProps {
  children: ReactNode
}

export function ParticipantProvider({ children }: ParticipantProviderProps) {
  const [participantId, setParticipantId] = useState<number | null>(null)
  const [roomId, setRoomId] = useState<number | null>(null)
  const [participantName, setParticipantName] = useState<string | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)

  useEffect(() => {
    // Load participant data from localStorage on mount
    const storedParticipantId = localStorage.getItem('linkease_participant_id')
    const storedRoomId = localStorage.getItem('linkease_room_id')
    const storedParticipantName = localStorage.getItem('linkease_participant_name')
    const storedAccessToken = localStorage.getItem('linkease_access_token')

    if (storedParticipantId && storedRoomId && storedParticipantName && storedAccessToken) {
      setParticipantId(parseInt(storedParticipantId))
      setRoomId(parseInt(storedRoomId))
      setParticipantName(storedParticipantName)
      setAccessToken(storedAccessToken)
    }
  }, [])

  const setParticipant = useCallback((id: number, roomId: number, name: string, token: string) => {
    setParticipantId(id)
    setRoomId(roomId)
    setParticipantName(name)
    setAccessToken(token)

    // Persist to localStorage
            localStorage.setItem('linkease_participant_id', id.toString())
        localStorage.setItem('linkease_room_id', roomId.toString())
        localStorage.setItem('linkease_participant_name', name)
        localStorage.setItem('linkease_access_token', token)
  }, [])

  const clearParticipant = useCallback(() => {
    setParticipantId(null)
    setRoomId(null)
    setParticipantName(null)
    setAccessToken(null)

    // Clear from localStorage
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
    setParticipant,
    clearParticipant,
  }

  return (
    <ParticipantContext.Provider value={value}>
      {children}
    </ParticipantContext.Provider>
  )
} 