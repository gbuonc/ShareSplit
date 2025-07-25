import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { useParticipant } from '@/contexts/ParticipantContext'
import { useAuth } from '@/hooks/useAuth'
import { useAdminParticipantRooms } from '@/hooks/useRoomData'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { 
  ArrowRight, 
  Users, 
  Coins, 
  Home
} from 'lucide-react'


interface ParticipantWithRoom {
  id: number
  name: string
  access_token: string
  token_used: boolean
  room: {
    id: number
    name: string
  }
}

interface ValidatedParticipant {
  id: number
  name: string
  roomId: number
  roomName: string
  token: string
}

export default function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const {
    participantId,
    roomId,
    accessedRooms,
    isLoading: participantLoading,
    setParticipant,
  } = useParticipant()
  const { data: adminParticipantRooms, isLoading: adminParticipantRoomsLoading } = useAdminParticipantRooms(user?.id)

  // Compute loading state once to prevent flickering
  const isLoading = useMemo(() => {
    return Boolean(participantLoading || authLoading || (user && adminParticipantRoomsLoading))
  }, [participantLoading, authLoading, user, adminParticipantRoomsLoading])

  // Create unified room list
  const unifiedRooms = useMemo(() => {
    const rooms: Array<{
      id: number
      name: string
      participantId: number
      participantName: string
      accessToken: string
      participantCount?: number
      totalExpenses?: number
      isAdminParticipant: boolean
    }> = []

    // Add admin participant rooms (with rich data)
    if (user && adminParticipantRooms) {
      adminParticipantRooms.forEach(room => {
        if (room.participant_id && room.access_token && room.participant_name) {
          rooms.push({
            id: room.id,
            name: room.name,
            participantId: room.participant_id,
            participantName: room.participant_name,
            accessToken: room.access_token,
            participantCount: room.participant_count,
            totalExpenses: room.total_expenses,
            isAdminParticipant: true
          })
        }
      })
    }

    // Add accessed rooms (filter out duplicates)
    if (accessedRooms) {
      accessedRooms.forEach(room => {
        // Check if this room is already in the list (from admin participant rooms)
        const isDuplicate = rooms.some(existingRoom => existingRoom.id === room.roomId)
        if (!isDuplicate) {
          rooms.push({
            id: room.roomId,
            name: room.roomName,
            participantId: room.participantId,
            participantName: room.participantName,
            accessToken: room.accessToken,
            isAdminParticipant: false
          })
        }
      })
    }

    return rooms
  }, [user, adminParticipantRooms, accessedRooms])

  // Debug logging
  const hasRooms = unifiedRooms.length > 0
  

  


  const queryClient = useQueryClient()

  // Form state
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [isJoining, setIsJoining] = useState(false)

  // Access validation state
  const [isValidating, setIsValidating] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [validatedParticipant, setValidatedParticipant] = useState<ValidatedParticipant | null>(null)
  const [isEntering, setIsEntering] = useState(false)

  // Pre-fill join code from hashbang (for PWA/sessionless onboarding)
  useEffect(() => {
    if (!code && window.location.hash) {
      // Accept only numeric, alphanumeric, or UUID codes
      const hash = window.location.hash.replace(/^#/, '')
      if (/^[a-zA-Z0-9-]{6,}$/.test(hash)) {
        setCode(hash)
      }
    }
  }, [code])

  useEffect(() => {
    // Wait for localStorage loading to complete
    if (participantLoading) return
    // If user already has a participant session, redirect to room
    if (participantId && roomId) {
      navigate('/room')
      return
    }
  }, [participantId, roomId, participantLoading, navigate])

  // Validate access token from hashbang
  useEffect(() => {
    const validateHashbangToken = async () => {
      if (!window.location.hash) return

      const token = window.location.hash.replace(/^#/, '')
      if (!/^[a-zA-Z0-9-]{6,}$/.test(token)) return

      setIsValidating(true)
      setValidationError('')

      try {
        // Try to validate the token
        const { data: participant, error: checkError } = await supabase
          .from('participants')
          .select(`
            id,
            name,
            access_token,
            token_used,
            room:rooms (
              id,
              name
            )
          `)
          .eq('access_token', token)
          .single<ParticipantWithRoom>()

        if (checkError || !participant) {
          setValidationError('Invalid access code')
          setIsValidating(false)
          return
        }

        if (participant.token_used) {
          setValidationError('This access code has already been used')
          setIsValidating(false)
          return
        }

        // Store validated participant data
        setValidatedParticipant({
          id: participant.id,
          name: participant.name,
          roomId: participant.room.id,
          roomName: participant.room.name,
          token: token,
        })

        // Clear hash from URL
        window.location.hash = ''

        setIsValidating(false)
      } catch (error) {
        console.error('Error validating access code:', error)
        setValidationError('Failed to validate access code')
        setIsValidating(false)
      }
    }

    validateHashbangToken()
  }, [])



  const handleEnterRoom = async () => {
    if (!validatedParticipant) return

    setIsEntering(true)
    setValidationError('')

    try {
      // Mark token as used with optimistic locking
      const { error: updateError } = await supabase
        .from('participants')
        .update({ token_used: true })
        .eq('id', validatedParticipant.id)
        .eq('access_token', validatedParticipant.token)
        .eq('token_used', false)

      if (updateError) {
        // Double-check if token was used by another session
        const { data: refreshCheck, error: refreshError } = await supabase
          .from('participants')
          .select('token_used')
          .eq('id', validatedParticipant.id)
          .single()

        if (refreshError || (refreshCheck && refreshCheck.token_used)) {
          setValidationError('This access code has already been used')
          setIsEntering(false)
          return
        }

        setValidationError('Failed to activate access code')
        setIsEntering(false)
        return
      }

      // Invalidate all relevant caches
      queryClient.invalidateQueries({ queryKey: ['validate-token'] })
      queryClient.invalidateQueries({
        queryKey: ['room', validatedParticipant.roomId.toString()],
      })
      queryClient.invalidateQueries({ queryKey: ['participant-data'] })
      queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })

      // Set participant context and navigate to room
      await setParticipant(
        validatedParticipant.id,
        validatedParticipant.roomId,
        validatedParticipant.name,
        validatedParticipant.token,
        validatedParticipant.roomName
      )
      navigate('/room')
    } catch (error) {
      console.error('Error entering room:', error)
      setValidationError('Failed to enter room')
      setIsEntering(false)
    }
  }

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      setCodeError(t('participant.invalidAccess.missingCode'))
      return
    }

    // Extract token from full URL if pasted
    let token = code.trim()
    try {
      const url = new URL(token)
      const pathParts = url.pathname.split('/')
      token = pathParts[pathParts.length - 1]
    } catch {
      // Not a URL, use the code as is
    }

    setCodeError('')
    setIsJoining(true)
    navigate(`/access/${token}`)
  }



  // Early return with loading spinner if hasRooms is still undefined
  if (hasRooms === undefined) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Main Content */}
      <div className="container mx-auto px-4 pb-32 space-y-6">
        {/* Loading state while context initializes or while fetching admin participant rooms */}
        {isLoading ? (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">{t('common.loading')}</p>
            </div>
          </div>
        ) : validatedParticipant ? (
          // Welcome Card for validated participant
          <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden max-w-md mx-auto">
            <div className="p-6 text-center">
              <h3 className="text-xl font-semibold text-foreground mb-2">
                {t('welcome.title', { name: validatedParticipant.name })}
              </h3>
              <p className="text-muted-foreground mb-4">
                {t('welcome.aboutToJoin', { roomName: validatedParticipant.roomName })}
              </p>
              <div className="text-sm text-muted-foreground mb-6 text-left">
                <p className="mb-2">{t('welcome.features.title')}</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>{t('welcome.features.addExpenses')}</li>
                  <li>{t('welcome.features.seeSpending')}</li>
                  <li>{t('welcome.features.trackBalances')}</li>
                  <li>{t('welcome.features.realTime')}</li>
                </ul>
              </div>
              <Button
                className="w-full h-12 text-base font-medium"
                onClick={handleEnterRoom}
                disabled={isEntering}
              >
                {isEntering ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                    {t('common.entering')}
                  </>
                ) : (
                  <>
                    {t('common.enterRoom')}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              {validationError && (
                <p className="text-sm text-destructive text-center mt-3">
                  {validationError}
                </p>
              )}
            </div>
          </div>
        ) : isValidating ? (
          // Loading state while validating
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                {t('common.validating')}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* 1. Prominent Logo and Empty State (only if no rooms at all) */}
            {accessedRooms.length === 0 && (!user || !adminParticipantRooms || adminParticipantRooms.length === 0) && !authLoading && !participantLoading && (
              <div className="text-center pt-4">
                <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Home className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {t('newPages.home.title')}
                </h3>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                  {t('newPages.home.description')}
                </p>
              </div>
            )}

            {/* 2. Join Room Form - Always Visible */}
            <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden max-w-md mx-auto">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-foreground mb-4 text-center">
                  {t('joinRoom.title')}
                </h3>
                <form onSubmit={handleJoinRoom} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="code" className="text-sm font-medium text-foreground">
                      {t('joinRoom.accessCode')}
                    </Label>
                    <Input
                      id="code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder={t('joinRoom.accessCodePlaceholder')}
                      className="h-12 text-base"
                      disabled={isJoining}
                    />
                  </div>
                  {codeError && (
                    <p className="text-sm text-destructive">
                      {codeError}
                    </p>
                  )}
                  <Button 
                    type="submit" 
                    className="w-full h-12 text-base font-medium"
                    disabled={isJoining}
                  >
                    {isJoining ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                        {t('common.joining')}
                      </>
                    ) : (
                      <>
                        {t('joinRoom.joinButton')}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>
              </div>
            </div>

            {/* 3. Unified Room List */}
            {unifiedRooms.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-muted-foreground" />
                  <h2 className="text-lg font-semibold text-foreground">
                    {t('home.myRooms')}
                  </h2>
                </div>
                <div className="space-y-3">
                  {unifiedRooms.map((room) => (
                    <div 
                      key={`room-${room.id}`} 
                      className="bg-card rounded-2xl border border-border/50 shadow-sm hover:bg-card/70 transition-colors cursor-pointer overflow-hidden"
                      onClick={async () => {
                        await setParticipant(
                          room.participantId,
                          room.id,
                          room.participantName,
                          room.accessToken,
                          room.name
                        )
                        navigate('/room')
                      }}
                    >
                      <div className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="font-semibold text-foreground mb-1">
                              {room.name}
                            </div>
                            <div className="text-sm text-muted-foreground flex items-center gap-4">
                              {room.participantCount && (
                                <span className="flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  {room.participantCount}
                                </span>
                              )}
                              {room.totalExpenses !== undefined && (
                                <span className="flex items-center gap-1">
                                  <Coins className="h-3 w-3" />
                                  ${room.totalExpenses.toFixed(2)}
                                </span>
                              )}
                              <span className="text-xs text-primary">
                                {t('home.joinedAs', { name: room.participantName })}
                              </span>
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Get Started Button (only if no rooms at all) */}
            {accessedRooms.length === 0 && (!user || !adminParticipantRooms || adminParticipantRooms.length === 0) && (
              <div className="text-center pt-4">
                <Button 
                  onClick={() => navigate('/admin')}
                  variant="outline"
                  className="h-12 px-6 text-base font-medium rounded-2xl"
                >
                  {t('newPages.home.action')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
} 