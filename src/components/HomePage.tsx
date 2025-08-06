import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { useParticipant } from '@/contexts/ParticipantContext'
import { useAuth } from '@/hooks/useAuth'
import { useAdminParticipantRooms } from '@/hooks/useRoomData'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp'
import { REGEXP_ONLY_DIGITS_AND_CHARS } from 'input-otp'

import { Card, CardTitle } from './ui/card'
import LoadingView from './ui/loading-view'
import SwirlingEffectSpinner from './ui/spinner'
import MyRooms from './MyRooms'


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

  // Check if user has any rooms (for empty state logic)
  const hasRooms = useMemo(() => {
    return accessedRooms.length > 0 || (user && adminParticipantRooms && adminParticipantRooms.length > 0)
  }, [accessedRooms.length, user, adminParticipantRooms])
  

  


  const queryClient = useQueryClient()

  // Form state
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [isJoining, setIsJoining] = useState(false)

  // OTP state handler
  const handleOTPChange = (value: string) => {
    setCode(value)
  }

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
        // Check if token looks like a UUID (access token) or 6-char code (invitation code)
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)
        
        let participant: ParticipantWithRoom | null = null
        let checkError: any = null

        if (isUuid) {
          // Try access_token first (UUID format)
          const result = await supabase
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
          
          participant = result.data
          checkError = result.error
        } else {
          // Try invitation_code (non-UUID format)
          const result = await supabase
            .from('participants')
            .select(`
              id,
              name,
              invitation_code,
              token_used,
              room:rooms (
                id,
                name
              )
            `)
            .eq('invitation_code', token.toUpperCase())
            .single<ParticipantWithRoom>()
          
          participant = result.data
          checkError = result.error
        }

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
      // No longer mark token as used - allow multiple uses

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
      <LoadingView />
    )
  }

  return (
    <div className="min-h-full container mx-auto pt-6 px-4 space-y-4 pb-12">
      {/* Loading state while context initializes or while fetching admin participant rooms */}
      {isLoading ? (
        <LoadingView />
      ) : validatedParticipant ? (
        // Welcome Card for validated participant
        <>
          {/* Logo for validated participant view */}
          <div className="text-center pt-4">
            <div className="flex justify-center mb-6">
              <img 
                src="/sharesplit.png" 
                alt="ShareSplit" 
                className="h-12 w-auto object-contain"
              />
            </div>
          </div>
          <Card>
            <h3 className="text-xl font-bold">
                {t('welcome.title', { name: validatedParticipant.name })}
              </h3>
              <p className="font-semibold text-muted-foreground mb-4">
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
                className="w-full"
                onClick={handleEnterRoom}
                disabled={isEntering}
              >
                {isEntering ? (
                  <>
                    <SwirlingEffectSpinner className="h-8 w-8 mr-2" />
                    {t('common.entering')}
                  </>
                ) : (
                  <>
                    {t('common.enterRoom')}
                    
                  </>
                )}
              </Button>
              {validationError && (
                <p className="text-sm text-destructive text-center mt-3">
                  {validationError}
                </p>
              )}
          </Card>
        </>
      ) : isValidating ? (
        // Loading state while validating
        <LoadingView />
      ) : (
        <>
          {/* Logo for all other views */}
          <div className="text-center pt-4">
            <div className="flex justify-center mb-6">
              <img 
                src="/sharesplit.png" 
                alt="ShareSplit" 
                className="h-12 w-auto object-contain"
              />
            </div>
          </div>

          {/* 1. Prominent Empty State (only if no rooms at all) */}
          {!hasRooms && !authLoading && !participantLoading && (
            <div className="text-center">
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {t('newPages.home.title')}
              </h3>
              <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                {t('newPages.home.description')}
              </p>
            </div>
          )}

          {/* 2. Join Room Form - Always Visible */}
          <Card className="text-center">
            <CardTitle>{t('joinRoom.title')}</CardTitle>
              <form onSubmit={handleJoinRoom} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="code" className="text-sm font-light text-muted-foreground">
                    {t('joinRoom.accessCode')}
                  </Label>
                  <InputOTP
                    maxLength={6}
                    inputMode="text"
                    pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
                    value={code}
                    onChange={handleOTPChange}
                    disabled={isJoining}
                  >
                    <InputOTPGroup className="mx-auto w-full uppercase">
                      <InputOTPSlot index={0} className="h-15 w-[16.66%] text-2xl"/>
                      <InputOTPSlot index={1} className="h-15 w-[16.66%] text-2xl"/>
                      <InputOTPSlot index={2} className="h-15 w-[16.66%] text-2xl"/>
                      <InputOTPSlot index={3} className="h-15 w-[16.66%] text-2xl"/>
                      <InputOTPSlot index={4} className="h-15 w-[16.66%] text-2xl"/>
                      <InputOTPSlot index={5} className="h-15 w-[16.66%] text-2xl"/>
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                {codeError && (
                  <p className="text-sm text-destructive">
                    {codeError}
                  </p>
                )}
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={isJoining}
                >
                  {isJoining ? (
                    <>
                      <SwirlingEffectSpinner className="h-8 w-8 mr-2" />
                      {t('common.joining')}
                    </>
                  ) : (
                    <>
                      {t('joinRoom.joinButton')}
                      
                    </>
                  )}
                </Button>
              </form>
          </Card>

          {/* 3. My Rooms Component */}
          <MyRooms />

          {/* 4. Get Started Button (only if no rooms at all) */}
          {!hasRooms && (
            <>
            <div className="relative my-10">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border"></span>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background text-muted-foreground px-2">{t('home.or')}</span>
              </div>
            </div>
            <div className="text-center">
              <Button 
                onClick={() => navigate('/admin')}
                variant="outline"
                className="text-foreground px-20 h-10"
              >
                {t('newPages.home.action')}
              </Button>
            </div>
            </>
          )}
        </>
      )}
    </div>
  )
} 