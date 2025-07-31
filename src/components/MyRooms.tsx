import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useAuth } from '@/hooks/useAuth'
import { useAdminParticipantRooms } from '@/hooks/useRoomData'
import { supabase } from '@/lib/supabase'
import { saveAccessedRooms } from '@/lib/storage'
import { ArrowRight, Users, Banknote } from 'lucide-react'
import LoadingView from './ui/loading-view'

interface ValidatedRoom {
  id: number
  name: string
  participantId: number
  participantName: string
  accessToken: string
  participantCount?: number
  totalExpenses?: number
  isAdminParticipant: boolean
  isValid: boolean
}

export default function MyRooms() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { accessedRooms, addAccessedRoom } = useParticipant()
  const { data: adminParticipantRooms, isLoading: adminParticipantRoomsLoading } = useAdminParticipantRooms(user?.id)

  // State for room validation
  const [validatedRooms, setValidatedRooms] = useState<ValidatedRoom[]>([])
  const [isValidating, setIsValidating] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  // Validate a single room against the database
  const validateRoom = async (room: {
    roomId: number
    roomName: string
    participantId: number
    participantName: string
    accessToken: string
  }): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('participants')
        .select('id, room_id, rooms(id, name)')
        .eq('access_token', room.accessToken)
        .eq('room_id', room.roomId)
        .single()

      return !error && !!data
    } catch (error) {
      console.warn(`Room ${room.roomId} validation failed:`, error)
      return false
    }
  }

  // Validate all accessed rooms
  const validateAccessedRooms = async (rooms: typeof accessedRooms): Promise<ValidatedRoom[]> => {
    const validatedRooms: ValidatedRoom[] = []

    for (const room of rooms) {
      const isValid = await validateRoom(room)
      validatedRooms.push({
        id: room.roomId,
        name: room.roomName,
        participantId: room.participantId,
        participantName: room.participantName,
        accessToken: room.accessToken,
        isAdminParticipant: false,
        isValid
      })
    }

    return validatedRooms
  }

  // Validate admin participant rooms
  const validateAdminRooms = async (rooms: any[]): Promise<ValidatedRoom[]> => {
    const validatedRooms: ValidatedRoom[] = []

    for (const room of rooms) {
      if (room.participant_id && room.access_token && room.participant_name) {
        const isValid = await validateRoom({
          roomId: room.id,
          roomName: room.name,
          participantId: room.participant_id,
          participantName: room.participant_name,
          accessToken: room.access_token
        })

        validatedRooms.push({
          id: room.id,
          name: room.name,
          participantId: room.participant_id,
          participantName: room.participant_name,
          accessToken: room.access_token,
          participantCount: room.participant_count,
          totalExpenses: room.total_expenses,
          isAdminParticipant: true,
          isValid
        })
      }
    }

    return validatedRooms
  }

  // Validate rooms on component mount and when rooms change
  useEffect(() => {
    const validateRooms = async () => {
      if (accessedRooms.length === 0 && (!user || !adminParticipantRooms || adminParticipantRooms.length === 0)) {
        setValidatedRooms([])
        return
      }

      setIsValidating(true)
      setValidationError(null)

      try {
        const validatedAccessedRooms = await validateAccessedRooms(accessedRooms)
        const validatedAdminRooms = user && adminParticipantRooms 
          ? await validateAdminRooms(adminParticipantRooms)
          : []

        // Combine rooms, filtering out duplicates and invalid rooms
        const allRooms = [...validatedAdminRooms, ...validatedAccessedRooms]
        const uniqueRooms = allRooms.filter((room, index, self) => 
          index === self.findIndex(r => r.id === room.id)
        )

        // Only show valid rooms
        const validRooms = uniqueRooms.filter(room => room.isValid)
        setValidatedRooms(validRooms)

        // Log removed rooms for debugging and clean up storage
        const removedRooms = uniqueRooms.filter(room => !room.isValid)
        if (removedRooms.length > 0) {
          console.log('Removed invalid rooms:', removedRooms.map(r => ({ id: r.id, name: r.name })))
          
          // Clean up invalid rooms from storage
          const validAccessedRooms = accessedRooms.filter(room => 
            !removedRooms.some(invalidRoom => invalidRoom.id === room.roomId)
          )
          
          if (validAccessedRooms.length !== accessedRooms.length) {
            try {
              await saveAccessedRooms(validAccessedRooms)
              console.log('Cleaned up invalid rooms from storage')
            } catch (error) {
              console.error('Failed to clean up invalid rooms from storage:', error)
            }
          }
        }

      } catch (error) {
        console.error('Error validating rooms:', error)
        setValidationError('Failed to validate rooms')
        // Fallback: show all rooms if validation fails
        const fallbackRooms = accessedRooms.map(room => ({
          id: room.roomId,
          name: room.roomName,
          participantId: room.participantId,
          participantName: room.participantName,
          accessToken: room.accessToken,
          isAdminParticipant: false,
          isValid: true // Assume valid as fallback
        }))
        setValidatedRooms(fallbackRooms)
      } finally {
        setIsValidating(false)
      }
    }

    // Only validate if not loading admin rooms
    if (!adminParticipantRoomsLoading) {
      validateRooms()
    }
  }, [accessedRooms, adminParticipantRooms, user, adminParticipantRoomsLoading])

  // Handle room access
  const handleRoomAccess = async (room: ValidatedRoom) => {
    try {
      await addAccessedRoom(
        room.id,
        room.name,
        room.participantId,
        room.participantName,
        room.accessToken
      )
      navigate('/room')
    } catch (error) {
      console.error('Error accessing room:', error)
    }
  }

  // Don't render if no rooms and not validating
  if (validatedRooms.length === 0 && !isValidating && !adminParticipantRoomsLoading) {
    return null
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold text-foreground">
          {t('home.myRooms')}
        </h2>
      </div>

      {validationError && (
        <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
          {validationError}
        </div>
      )}

      {isValidating ? (
        <LoadingView />
      ) : (
        <div className="space-y-3">
          {validatedRooms.map((room) => (
            <div 
              key={`room-${room.id}`} 
              className="bg-card rounded-2xl border border-border/50 shadow-sm hover:bg-card/70 transition-colors cursor-pointer overflow-hidden"
              onClick={() => handleRoomAccess(room)}
            >
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="font-semibold text-foreground mb-1">
                      {room.name}
                    </div>
                    <div className="text-sm text-muted-foreground flex items-center gap-4">
                      {room.participantCount !== undefined && (
                        <span className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          {room.participantCount}
                        </span>
                      )}
                      {room.totalExpenses !== undefined && (
                        <span className="flex items-center gap-1">
                          <Banknote className="h-4 w-4" />
                          {room.totalExpenses.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
} 